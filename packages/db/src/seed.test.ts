import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createMemoryDb, type Db } from './client';
import { seedDemo, type DemoIds } from './seed';
import * as s from './schema';

let db: Db;
let close: () => Promise<void>;
let ids: DemoIds;

beforeAll(async () => {
  ({ db, close } = await createMemoryDb());
  ids = await seedDemo(db, new Date('2026-12-03T12:00:00'));
});
afterAll(() => close());

describe('demo seed', () => {
  it('creates a parent linked to two children', async () => {
    const links = await db.select().from(s.guardianLinks).where(eq(s.guardianLinks.userId, ids.parentId));
    expect(links.map((l) => l.studentId).sort()).toEqual([ids.avaId, ids.leoId].sort());
  });

  it('stores only the card brand and last 4 digits for payments', async () => {
    const [payment] = await db.select().from(s.payments);
    expect(payment?.cardLast4).toBe('4242');
    expect(Object.keys(payment ?? {})).not.toContain('cardNumber');
  });
});
