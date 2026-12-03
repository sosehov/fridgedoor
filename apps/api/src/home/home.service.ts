import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { schema as s, type Db } from '@fridgedoor/db';
import { buildHomeFeed, type ChildRef, type FeedItem, type HomeFeed } from '@fridgedoor/shared';
import { DB } from '../tokens';

interface ChildInfo {
  id: string;
  name: string;
  grade: string | null;
  schoolId: string;
  classIds: string[];
}

@Injectable()
export class HomeService {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Everything a parent should see on their home screen, already sorted into sections. */
  async getHome(userId: string, now: Date = new Date()): Promise<HomeFeed> {
    const children = await this.childrenOf(userId);
    if (children.length === 0) return buildHomeFeed([], now);

    const items = [
      ...(await this.postItems(userId, children)),
      ...(await this.feeItems(children)),
      ...(await this.followupItems(children)),
    ];
    return buildHomeFeed(items, now);
  }

  /** Marks an action post as done (or not done) for this parent. */
  async setDone(userId: string, postId: string, done: boolean): Promise<void> {
    const children = await this.childrenOf(userId);
    const visible = (await this.postItems(userId, children)).some((p) => p.id === postId);
    if (!visible) throw new NotFoundException('Post not found.');

    const doneAt = done ? new Date() : null;
    await this.db
      .insert(s.postStatuses)
      .values({ postId, userId, doneAt, seenAt: new Date() })
      .onConflictDoUpdate({
        target: [s.postStatuses.postId, s.postStatuses.userId],
        set: { doneAt, updatedAt: new Date() },
      });
    await this.db.insert(s.activities).values({
      actorType: 'user',
      actorUserId: userId,
      action: done ? 'marked_done' : 'unmarked_done',
      targetType: 'post',
      targetId: postId,
    });
  }

  private async childrenOf(userId: string): Promise<ChildInfo[]> {
    const rows = await this.db
      .select({ student: s.students })
      .from(s.guardianLinks)
      .innerJoin(s.students, eq(s.students.id, s.guardianLinks.studentId))
      .where(and(eq(s.guardianLinks.userId, userId), eq(s.guardianLinks.canReceiveInfo, true)));
    if (rows.length === 0) return [];

    const enrolled = await this.db
      .select()
      .from(s.enrollments)
      .where(inArray(s.enrollments.studentId, rows.map((r) => r.student.id)));

    return rows.map(({ student }) => ({
      id: student.id,
      name: student.preferredName ?? student.firstName,
      grade: student.grade,
      schoolId: student.schoolId,
      classIds: enrolled.filter((e) => e.studentId === student.id).map((e) => e.classId),
    }));
  }

  private async postItems(userId: string, children: ChildInfo[]): Promise<FeedItem[]> {
    if (children.length === 0) return [];
    const classIds = [...new Set(children.flatMap((c) => c.classIds))];
    const schoolIds = [...new Set(children.map((c) => c.schoolId))];

    const rows = await this.db
      .select({ post: s.posts, audience: s.postAudiences, cls: s.classes })
      .from(s.postAudiences)
      .innerJoin(s.posts, eq(s.posts.id, s.postAudiences.postId))
      .leftJoin(s.classes, eq(s.classes.id, s.postAudiences.classId))
      .where(
        and(
          eq(s.posts.status, 'published'),
          inArray(s.posts.schoolId, schoolIds),
          or(
            eq(s.postAudiences.wholeSchool, true),
            classIds.length ? inArray(s.postAudiences.classId, classIds) : isNull(s.posts.id),
          ),
        ),
      );
    if (rows.length === 0) return [];

    const postIds = [...new Set(rows.map((r) => r.post.id))];
    const statuses = await this.db
      .select()
      .from(s.postStatuses)
      .where(and(eq(s.postStatuses.userId, userId), inArray(s.postStatuses.postId, postIds)));
    const authors = await this.db
      .select({ id: s.users.id, name: s.users.name })
      .from(s.users)
      .where(inArray(s.users.id, [...new Set(rows.map((r) => r.post.authorUserId))]));
    const authorName = new Map(authors.map((a) => [a.id, a.name]));

    // A post can reach the parent through several audiences: merge them.
    const byPost = new Map<string, { post: typeof s.posts.$inferSelect; kids: Map<string, ChildRef>; classNames: Set<string>; wholeSchool: boolean }>();
    for (const { post, audience, cls } of rows) {
      const entry = byPost.get(post.id) ?? { post, kids: new Map(), classNames: new Set(), wholeSchool: false };
      const reached = audience.wholeSchool
        ? children.filter((c) => c.schoolId === post.schoolId)
        : children.filter((c) => audience.classId && c.classIds.includes(audience.classId));
      for (const c of reached) entry.kids.set(c.id, { id: c.id, name: c.name });
      if (audience.wholeSchool) entry.wholeSchool = true;
      if (cls) entry.classNames.add(cls.name);
      byPost.set(post.id, entry);
    }

    return [...byPost.values()].map(({ post, kids, classNames, wholeSchool }) => {
      const status = statuses.find((st) => st.postId === post.id);
      const where = wholeSchool ? 'Whole school' : [...classNames].join(', ');
      const date = post.type === 'event' ? post.startsAt : post.dueAt;
      return {
        id: post.id,
        kind: 'post',
        type: post.type,
        title: post.title,
        context: `${where} · ${authorName.get(post.authorUserId) ?? ''}`,
        children: [...kids.values()],
        date: date ? date.toISOString() : null,
        urgent: post.urgent,
        done: !!status?.doneAt,
        allDay: post.allDay,
        publishedAt: (post.publishedAt ?? post.createdAt).toISOString(),
      } satisfies FeedItem;
    });
  }

  /** One card per child per unpaid fee, as parents pay per child. */
  private async feeItems(children: ChildInfo[]): Promise<FeedItem[]> {
    const schoolIds = [...new Set(children.map((c) => c.schoolId))];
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

    const paid = await this.db
      .select({ feeItemId: s.orderLines.feeItemId, studentId: s.orderLines.studentId })
      .from(s.orderLines)
      .innerJoin(s.orders, eq(s.orders.id, s.orderLines.orderId))
      .where(and(eq(s.orders.status, 'paid'), inArray(s.orderLines.studentId, children.map((c) => c.id))));
    const isPaid = (feeId: string, studentId: string) =>
      paid.some((p) => p.feeItemId === feeId && p.studentId === studentId);

    const items = new Map<string, FeedItem>();
    for (const { fee, assignment } of rows) {
      for (const child of children) {
        const applies =
          assignment.wholeSchool ||
          (assignment.grade !== null && assignment.grade === child.grade) ||
          (assignment.classId !== null && child.classIds.includes(assignment.classId)) ||
          assignment.studentId === child.id;
        const key = `${fee.id}:${child.id}`;
        if (!applies || isPaid(fee.id, child.id) || items.has(key)) continue;
        items.set(key, {
          id: key,
          kind: 'fee',
          type: 'action',
          title: fee.title,
          context: 'Payment',
          children: [{ id: child.id, name: child.name }],
          date: fee.dueAt ? fee.dueAt.toISOString() : null,
          urgent: false,
          done: false,
          amountCents: fee.priceCents,
          amountMayVary: fee.priceMayVary,
          publishedAt: fee.createdAt.toISOString(),
        });
      }
    }
    return [...items.values()];
  }

  private async followupItems(children: ChildInfo[]): Promise<FeedItem[]> {
    const rows = await this.db
      .select()
      .from(s.absenceFollowups)
      .where(and(eq(s.absenceFollowups.status, 'open'), inArray(s.absenceFollowups.studentId, children.map((c) => c.id))));
    return rows.map((f) => {
      const child = children.find((c) => c.id === f.studentId)!;
      return {
        id: f.id,
        kind: 'followup',
        type: 'action',
        title: `${child.name} was marked absent. Please let the school know why.`,
        context: 'School office',
        children: [{ id: child.id, name: child.name }],
        date: null,
        urgent: true,
        done: false,
        publishedAt: f.createdAt.toISOString(),
      } satisfies FeedItem;
    });
  }
}
