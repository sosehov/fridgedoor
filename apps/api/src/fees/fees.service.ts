import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { schema as s, type Db } from '@fridgedoor/db';
import type { FeeOption, FeedItem, Receipt } from '@fridgedoor/shared';
import { childrenOf, type ChildInfo } from '../children';
import { DB } from '../tokens';

@Injectable()
export class FeesService {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** One entry per child per open fee not yet paid. Skipped ones are included, marked skipped. */
  async feeItems(children: ChildInfo[]): Promise<FeedItem[]> {
    if (children.length === 0) return [];
    const schoolIds = [...new Set(children.map((c) => c.schoolId))];
    const childIds = children.map((c) => c.id);
    const rows = await this.db
      .select({ fee: s.feeItems, assignment: s.feeAssignments })
      .from(s.feeAssignments)
      .innerJoin(s.feeItems, eq(s.feeItems.id, s.feeAssignments.feeItemId))
      .innerJoin(s.schoolYears, eq(s.schoolYears.id, s.feeItems.schoolYearId))
      .where(
        and(
          eq(s.feeItems.status, 'open'),
          eq(s.schoolYears.isCurrent, true),
          inArray(s.schoolYears.schoolId, schoolIds),
        ),
      );
    if (rows.length === 0) return [];
    const feeIds = [...new Set(rows.map((r) => r.fee.id))];

    const paid = await this.db
      .select({ feeItemId: s.orderLines.feeItemId, studentId: s.orderLines.studentId })
      .from(s.orderLines)
      .innerJoin(s.orders, eq(s.orders.id, s.orderLines.orderId))
      .where(and(eq(s.orders.status, 'paid'), inArray(s.orderLines.studentId, childIds)));
    const skips = await this.db
      .select()
      .from(s.feeSkips)
      .where(and(inArray(s.feeSkips.feeItemId, feeIds), inArray(s.feeSkips.studentId, childIds)));
    const options = await this.db.select().from(s.feeOptions).where(inArray(s.feeOptions.feeItemId, feeIds));
    const has = (list: { feeItemId: string; studentId: string }[], feeId: string, studentId: string) =>
      list.some((p) => p.feeItemId === feeId && p.studentId === studentId);

    const items = new Map<string, FeedItem>();
    for (const { fee, assignment } of rows) {
      for (const child of children) {
        const applies =
          assignment.wholeSchool ||
          (assignment.grade !== null && assignment.grade === child.grade) ||
          (assignment.classId !== null && child.classIds.includes(assignment.classId)) ||
          assignment.studentId === child.id;
        const key = `${fee.id}:${child.id}`;
        if (!applies || has(paid, fee.id, child.id) || items.has(key)) continue;
        items.set(key, {
          id: key,
          kind: 'fee',
          type: 'action',
          title: fee.title,
          body: fee.description ?? '',
          author: null,
          classNames: [],
          wholeSchool: assignment.wholeSchool,
          children: [{ id: child.id, name: child.name }],
          date: fee.dueAt ? fee.dueAt.toISOString() : null,
          urgent: false,
          done: false,
          skipped: !fee.required && has(skips, fee.id, child.id),
          fee: {
            feeId: fee.id,
            studentId: child.id,
            required: fee.required,
            options: options
              .filter((o) => o.feeItemId === fee.id)
              .map((o) => ({ name: o.name, required: o.required, choices: o.choices as FeeOption['choices'] })),
          },
          amountCents: fee.priceCents,
          amountMayVary: fee.priceMayVary,
          media: [],
          publishedAt: fee.createdAt.toISOString(),
        });
      }
    }
    return [...items.values()];
  }

  /** Skips (or un-skips) an optional fee for one child. Required fees can't be skipped. */
  async setSkipped(userId: string, feeId: string, studentId: string, skipped: boolean): Promise<void> {
    const { item } = await this.findPayable(userId, feeId, studentId);
    if (item.fee!.required) throw new BadRequestException('This fee is required and can’t be skipped.');

    if (skipped) {
      await this.db
        .insert(s.feeSkips)
        .values({ feeItemId: feeId, studentId, skippedByUserId: userId })
        .onConflictDoNothing();
    } else {
      await this.db.delete(s.feeSkips).where(and(eq(s.feeSkips.feeItemId, feeId), eq(s.feeSkips.studentId, studentId)));
    }
    await this.db.insert(s.activities).values({
      actorType: 'user',
      actorUserId: userId,
      action: skipped ? 'skipped_fee' : 'unskipped_fee',
      targetType: 'fee_item',
      targetId: feeId,
      context: { studentId },
    });
  }

  /**
   * Demo only: records a successful payment without charging anything, as if the
   * card had been accepted. Real payments will go through Stripe (US-21).
   */
  async payDemo(userId: string, feeId: string, studentId: string, chosen: Record<string, string>): Promise<Receipt> {
    const { item, child } = await this.findPayable(userId, feeId, studentId);
    const amountCents = item.amountCents! + priceChange(item.fee!.options, chosen);
    const receiptNumber = `DEMO-${new Date().getFullYear()}-${randomBytes(4).toString('hex').toUpperCase()}`;
    const paidAt = new Date();

    await this.db.transaction(async (tx) => {
      const [order] = await tx
        .insert(s.orders)
        .values({ userId, status: 'paid', totalCents: amountCents, receiptNumber })
        .returning();
      await tx.insert(s.orderLines).values({ orderId: order!.id, feeItemId: feeId, studentId, chosenOptions: chosen, amountCents });
      // No card is involved, so no card brand or last 4 digits.
      await tx.insert(s.payments).values({ orderId: order!.id, processor: 'demo', amountCents, status: 'succeeded', paidAt });
      // Paying for a skipped fee un-skips it.
      await tx.delete(s.feeSkips).where(and(eq(s.feeSkips.feeItemId, feeId), eq(s.feeSkips.studentId, studentId)));
      await tx.insert(s.activities).values({
        actorType: 'user',
        actorUserId: userId,
        action: 'paid',
        targetType: 'order',
        targetId: order!.id,
        context: { feeItemId: feeId, studentId, demo: true },
      });
    });

    return {
      receiptNumber,
      paidAt: paidAt.toISOString(),
      totalCents: amountCents,
      lines: [{ title: item.title, childName: child.name, options: chosen, amountCents }],
    };
  }

  /** The fee entry for one of this guardian's children, if they may pay for it and it's still unpaid. */
  private async findPayable(userId: string, feeId: string, studentId: string) {
    const children = await childrenOf(this.db, userId);
    const child = children.find((c) => c.id === studentId);
    const item = child && (await this.feeItems([child])).find((i) => i.fee!.feeId === feeId);
    if (!child || !item) {
      // Also covers fees already paid: they are no longer listed.
      const paid = child && (await this.isPaid(feeId, studentId));
      if (paid) throw new ConflictException('Already paid.');
      throw new NotFoundException('Fee not found.');
    }
    if (!child.canPay) throw new ForbiddenException('This account can’t pay for this child.');
    return { item, child };
  }

  private async isPaid(feeId: string, studentId: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: s.orderLines.id })
      .from(s.orderLines)
      .innerJoin(s.orders, eq(s.orders.id, s.orderLines.orderId))
      .where(and(eq(s.orders.status, 'paid'), eq(s.orderLines.feeItemId, feeId), eq(s.orderLines.studentId, studentId)));
    return rows.length > 0;
  }
}

/** Checks the parent's choices against the fee's options, and returns the price change they make. */
export function priceChange(options: FeeOption[], chosen: Record<string, string>): number {
  for (const name of Object.keys(chosen)) {
    if (!options.some((o) => o.name === name)) throw new BadRequestException(`Unknown option: ${name}.`);
  }
  let change = 0;
  for (const option of options) {
    const label = chosen[option.name];
    if (label === undefined) {
      if (option.required) throw new BadRequestException(`Choose a ${option.name}.`);
      continue;
    }
    const choice = option.choices.find((c) => c.label === label);
    if (!choice) throw new BadRequestException(`Unknown choice for ${option.name}: ${label}.`);
    change += choice.priceChangeCents;
  }
  return change;
}
