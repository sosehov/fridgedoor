import { existsSync } from 'node:fs';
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
  ids = await seedDemo(db, new Date('2026-12-03T12:00:00-05:00'));
});
afterAll(() => close());

describe('demo seed', () => {
  it('creates a parent linked to three children', async () => {
    const links = await db.select().from(s.guardianLinks).where(eq(s.guardianLinks.userId, ids.parentId));
    expect(links.map((l) => l.studentId).sort()).toEqual([ids.avaId, ids.leoId, ids.milaId].sort());
  });

  it('uses placeholder drawings that exist in the web app, each with a description', async () => {
    const media = await db.select().from(s.attachments);
    expect(media.length).toBeGreaterThan(0);
    for (const m of media) {
      const image = m.posterStorageKey ?? m.storageKey;
      expect(image).toMatch(/^demo\/.+\.svg$/);
      expect(existsSync(new URL(`../../../apps/web/public/${image}`, import.meta.url)), image).toBe(true);
      expect(m.altText).toBeTruthy();
    }
  });

  it('sets dates in Toronto time, whatever the server’s time zone', async () => {
    const [hairDay] = await db.select().from(s.posts).where(eq(s.posts.title, 'Crazy hair day'));
    expect(hairDay?.startsAt?.toISOString()).toBe('2026-12-04T05:00:00.000Z'); // midnight in Toronto
  });

  it('stores only the card brand and last 4 digits for payments', async () => {
    const [payment] = await db.select().from(s.payments);
    expect(payment?.cardLast4).toBe('4242');
    expect(Object.keys(payment ?? {})).not.toContain('cardNumber');
  });
});
