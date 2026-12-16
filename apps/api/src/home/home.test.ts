import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { and, eq } from 'drizzle-orm';
import { createMemoryDb, schema, seedDemo, type Db, type DemoIds } from '@fridgedoor/db';
import type { HomeFeed } from '@fridgedoor/shared';
import { AppModule } from '../app.module';
import { HomeService } from './home.service';

const now = new Date('2026-12-03T12:00:00-05:00');
let db: Db;
let close: () => Promise<void>;
let ids: DemoIds;
let home: HomeService;
let app: INestApplication;

beforeAll(async () => {
  ({ db, close } = await createMemoryDb());
  ids = await seedDemo(db, now);
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.create(db, { demoMode: true })],
  }).compile();
  app = moduleRef.createNestApplication();
  await app.init();
  home = app.get(HomeService);
});
afterAll(async () => {
  await app.close();
  await close();
});

const titles = (list: { title: string }[]) => list.map((i) => i.title);

const everything = (h: HomeFeed) => [...h.urgent, ...h.needsYou, ...h.done, ...h.skipped, ...h.comingUp, ...h.feed];

describe('parent home screen (Maria: Ava in Grade 3, Leo in Grade 6, Mila in JK)', () => {
  it('shows what needs her, overdue first, including unpaid fees per child', async () => {
    const feed = await home.getHome(ids.parentId, now);
    expect(feed.needsYou.map((i) => [i.title, i.children.map((c) => c.name).join(', ')])).toEqual([
      ['Update your emergency contacts', 'Ava, Leo, Mila'], // overdue
      ['Field trip permission form', 'Ava'], // due tomorrow
      ['Gift of Giving 2026/2027', 'Ava'], // Leo's and Mila's are paid
      ['Popcorn Fridays 2026/2027', 'Ava'], // Mila's is paid
      ['Popcorn Fridays 2026/2027', 'Leo'],
      ['Book your interview', 'Mila'],
      ['Grade 6 trip: Museum of Nature', 'Leo'],
    ]);
    const giving = feed.needsYou.find((i) => i.title.startsWith('Gift'))!;
    expect(giving.amountCents).toBe(200);
    expect(giving.amountMayVary).toBe(true);
  });

  it('puts the interview booking in "Needs you", not between the photos in the feed', async () => {
    const feed = await home.getHome(ids.parentId, now);
    expect(titles(feed.needsYou)).toContain('Book your interview');
    expect(titles(feed.feed.filter((i) => i.author === 'Mme Dubois'))).toEqual([
      'Painting morning', 'Our tallest block tower yet', 'This week in JK',
    ]);
  });

  it('shows the next 14 days of events under "Coming up"', async () => {
    const feed = await home.getHome(ids.parentId, now);
    expect(titles(feed.comingUp)).toEqual([
      'Crazy hair day', 'Parent–teacher interviews', 'Winter concert', 'PA day: no school', 'Math unit test',
    ]);
  });

  it('has only updates and photos in the feed, newest first, with their teacher and class', async () => {
    const { feed } = await home.getHome(ids.parentId, now);
    expect(titles(feed)).toEqual([
      'Science fair photos', 'Painting morning', 'Our tallest block tower yet', 'Next week we start our poetry unit', 'This week in JK',
    ]);
    expect(feed.find((i) => i.title === 'This week in JK')).toMatchObject({
      author: 'Mme Dubois', classNames: ['JK · Room 2'], wholeSchool: false, children: [{ id: ids.milaId, name: 'Mila' }],
    });
  });

  it('returns photos and videos with their size and description', async () => {
    const { feed } = await home.getHome(ids.parentId, now);
    const photos = feed.find((i) => i.title === 'Painting morning')!.media;
    expect(photos.map((m) => m.url)).toEqual(['/demo/painting.svg', '/demo/handprints.svg', '/demo/leaves.svg']);
    expect(photos[0]).toMatchObject({ kind: 'image', width: 800, height: 600, alt: expect.any(String) });
    expect(feed.find((i) => i.title.includes('block tower'))!.media).toMatchObject([
      { kind: 'video', url: null, posterUrl: '/demo/block-tower.svg', durationSeconds: 42 },
    ]);
  });

  it('never shows drafts or posts for classes her children are not in', async () => {
    const all = titles(everything(await home.getHome(ids.parentId, now)));
    expect(all).not.toContain('Draft: pizza lunch volunteers');
    expect(all).not.toContain('Grade 1 reading buddies start Monday');
  });

  it('shows another family only their own children’s items', async () => {
    const feed = await home.getHome(ids.otherParentId, now);
    const all = everything(feed);
    expect(feed.children.map((c) => c.name)).toEqual(['Mia', 'Noah']);
    expect(titles(all)).toContain('Grade 1 reading buddies start Monday');
    expect(titles(all)).not.toContain('Math unit test');
    expect(all.some((i) => i.author === 'Mme Dubois')).toBe(false);
    expect(JSON.stringify(feed)).not.toContain('painting');
  });

  it('shows an unexplained absence as urgent, only to that child’s family', async () => {
    const sam = await home.getHome(ids.otherParentId, now);
    expect(sam.urgent).toMatchObject([{ kind: 'followup', children: [{ name: 'Noah' }] }]);
    expect((await home.getHome(ids.parentId, now)).urgent).toEqual([]);
  });

  it('shows each item in exactly one place', async () => {
    const all = everything(await home.getHome(ids.parentId, now));
    expect(new Set(all.map((i) => i.id)).size).toBe(all.length);
  });

  it('shows nothing about a child when the guardian may not receive information', async () => {
    const link = and(eq(schema.guardianLinks.userId, ids.parentId), eq(schema.guardianLinks.studentId, ids.milaId));
    await db.update(schema.guardianLinks).set({ canReceiveInfo: false }).where(link);
    try {
      const feed = await home.getHome(ids.parentId, now);
      expect(feed.children.map((c) => c.name)).toEqual(['Ava', 'Leo']);
      expect(JSON.stringify(feed)).not.toMatch(/Mila|Dubois/);
    } finally {
      await db.update(schema.guardianLinks).set({ canReceiveInfo: true }).where(link);
    }
  });
});

describe('new posts in the class feed', () => {
  const fresh = ['Science fair photos', 'Painting morning', 'Our tallest block tower yet'];
  const unseen = (h: HomeFeed) => titles(h.feed.filter((i) => !i.seen));
  const put = (userId: string, postIds: unknown) =>
    request(app.getHttpServer()).put('/api/posts/seen').set('X-Demo-User', userId).send({ postIds });

  it('counts posts the parent has not seen yet, and clears them once seen', async () => {
    const before = await home.getHome(ids.parentId, now);
    expect(unseen(before)).toEqual(fresh);

    const painting = before.feed.find((i) => i.title === 'Painting morning')!;
    await put(ids.parentId, [painting.id]).expect(204);
    expect(unseen(await home.getHome(ids.parentId, now))).toEqual(fresh.filter((t) => t !== 'Painting morning'));

    const [logged] = await db.select().from(schema.activities).where(eq(schema.activities.action, 'marked_seen'));
    expect(logged).toMatchObject({ actorUserId: ids.parentId, details: { postIds: [painting.id] } });

    await put(ids.parentId, before.feed.map((i) => i.id)).expect(204);
    expect(unseen(await home.getHome(ids.parentId, now))).toEqual([]);
  });

  it('is counted for each parent separately', async () => {
    expect(unseen(await home.getHome(ids.otherParentId, now))).toEqual(['Science fair photos', 'Grade 1 reading buddies start Monday']);
  });

  it('ignores posts the parent cannot see', async () => {
    const other = await home.getHome(ids.otherParentId, now);
    const grade1Post = other.feed.find((i) => i.title.startsWith('Grade 1'))!;
    await put(ids.parentId, [grade1Post.id]).expect(204);
    const rows = await db.select().from(schema.postStatuses).where(eq(schema.postStatuses.postId, grade1Post.id));
    expect(rows).toEqual([]);
  });

  it('rejects anything but a list of post ids', async () => {
    await put(ids.parentId, 'all').expect(400);
    await put(ids.parentId, ['not-an-id']).expect(400);
  });
});

describe('HTTP API', () => {
  it('marks a post done and undoes it', async () => {
    const before = await request(app.getHttpServer()).get('/api/home').set('X-Demo-User', ids.parentId).expect(200);
    const form = before.body.needsYou.find((i: { title: string }) => i.title === 'Field trip permission form');

    await request(app.getHttpServer()).put(`/api/posts/${form.id}/done`).set('X-Demo-User', ids.parentId).expect(204);
    const after = await request(app.getHttpServer()).get('/api/home').set('X-Demo-User', ids.parentId).expect(200);
    expect(titles(after.body.needsYou)).not.toContain('Field trip permission form');
    expect(after.body.done).toEqual([expect.objectContaining({ title: 'Field trip permission form', done: true })]);

    await request(app.getHttpServer()).delete(`/api/posts/${form.id}/done`).set('X-Demo-User', ids.parentId).expect(204);
    const undone = await request(app.getHttpServer()).get('/api/home').set('X-Demo-User', ids.parentId).expect(200);
    expect(titles(undone.body.needsYou)).toContain('Field trip permission form');
  });

  it('refuses to mark done a post the parent cannot see', async () => {
    const other = await home.getHome(ids.otherParentId, now);
    const grade1Post = other.feed.find((i) => i.title.startsWith('Grade 1'))!;
    await request(app.getHttpServer()).put(`/api/posts/${grade1Post.id}/done`).set('X-Demo-User', ids.parentId).expect(404);
  });

  it('rejects requests without a demo user', async () => {
    await request(app.getHttpServer()).get('/api/home').expect(400);
  });
});

describe('fees: skip and demo pay', () => {
  const server = () => request(app.getHttpServer());
  const fee = async (title: string, child: string, userId = ids.parentId) => {
    const h = await home.getHome(userId, now);
    const item = [...h.needsYou, ...h.skipped].find((i) => i.title === title && i.children[0]?.name === child);
    return item!.fee!;
  };
  const path = (f: { feeId: string; studentId: string }, action: string) => `/api/fees/${f.feeId}/students/${f.studentId}/${action}`;
  const entries = async (title: string, list: 'needsYou' | 'skipped') =>
    (await home.getHome(ids.parentId, now))[list].filter((i) => i.title === title).map((i) => i.children[0]!.name);

  it('marks which fees are required', async () => {
    expect((await fee('Popcorn Fridays 2026/2027', 'Ava')).required).toBe(false);
    expect((await fee('Grade 6 trip: Museum of Nature', 'Leo')).required).toBe(true);
  });

  it('skips an optional fee for one child, records it, and undoes it', async () => {
    const popcorn = await fee('Popcorn Fridays 2026/2027', 'Ava');
    await server().put(path(popcorn, 'skip')).set('X-Demo-User', ids.parentId).expect(204);
    expect(await entries('Popcorn Fridays 2026/2027', 'needsYou')).toEqual(['Leo']);
    expect(await entries('Popcorn Fridays 2026/2027', 'skipped')).toEqual(['Ava']);
    const [skip] = await db.select().from(schema.feeSkips);
    expect(skip).toMatchObject({ feeItemId: popcorn.feeId, studentId: ids.avaId, skippedByUserId: ids.parentId });
    const logged = await db.select().from(schema.activities).where(eq(schema.activities.action, 'skipped_fee'));
    expect(logged).toMatchObject([{ actorUserId: ids.parentId, targetId: popcorn.feeId, context: { studentId: ids.avaId } }]);

    await server().delete(path(popcorn, 'skip')).set('X-Demo-User', ids.parentId).expect(204);
    expect(await entries('Popcorn Fridays 2026/2027', 'needsYou')).toEqual(['Ava', 'Leo']);
    expect(await db.select().from(schema.feeSkips)).toEqual([]);
  });

  it('refuses to skip a required fee', async () => {
    const trip = await fee('Grade 6 trip: Museum of Nature', 'Leo');
    await server().put(path(trip, 'skip')).set('X-Demo-User', ids.parentId).expect(400);
  });

  it('refuses to skip or pay for someone else’s child', async () => {
    const noahs = await fee('Popcorn Fridays 2026/2027', 'Noah', ids.otherParentId);
    await server().put(path(noahs, 'skip')).set('X-Demo-User', ids.parentId).expect(404);
    await server().post(path(noahs, 'pay')).set('X-Demo-User', ids.parentId).send({ options: { Flavour: 'Butter' } }).expect(404);
  });

  it('refuses when the guardian may not pay for this child', async () => {
    const link = and(eq(schema.guardianLinks.userId, ids.parentId), eq(schema.guardianLinks.studentId, ids.leoId));
    await db.update(schema.guardianLinks).set({ canPay: false }).where(link);
    try {
      const leos = await fee('Popcorn Fridays 2026/2027', 'Leo');
      await server().put(path(leos, 'skip')).set('X-Demo-User', ids.parentId).expect(403);
      await server().post(path(leos, 'pay')).set('X-Demo-User', ids.parentId).send({ options: { Flavour: 'Butter' } }).expect(403);
    } finally {
      await db.update(schema.guardianLinks).set({ canPay: true }).where(link);
    }
  });

  it('needs a valid choice for each required option', async () => {
    const popcorn = await fee('Popcorn Fridays 2026/2027', 'Leo');
    await server().post(path(popcorn, 'pay')).set('X-Demo-User', ids.parentId).send({}).expect(400);
    await server().post(path(popcorn, 'pay')).set('X-Demo-User', ids.parentId).send({ options: { Flavour: 'Caramel' } }).expect(400);
  });

  it('in demo mode, pays: records order and payment, shows a receipt, and takes the fee off the list', async () => {
    const popcorn = await fee('Popcorn Fridays 2026/2027', 'Leo');
    const res = await server()
      .post(path(popcorn, 'pay'))
      .set('X-Demo-User', ids.parentId)
      .send({ options: { Flavour: 'Cheddar' } })
      .expect(201);
    expect(res.body).toMatchObject({
      receiptNumber: expect.stringMatching(/^DEMO-\d{4}-[0-9A-F]{8}$/),
      totalCents: 1800,
      lines: [{ title: 'Popcorn Fridays 2026/2027', childName: 'Leo', options: { Flavour: 'Cheddar' }, amountCents: 1800 }],
    });

    const [order] = await db.select().from(schema.orders).where(eq(schema.orders.receiptNumber, res.body.receiptNumber));
    expect(order).toMatchObject({ userId: ids.parentId, status: 'paid', totalCents: 1800 });
    const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.orderId, order!.id));
    expect(payment).toMatchObject({ processor: 'demo', status: 'succeeded', cardBrand: null, cardLast4: null });
    const logged = await db.select().from(schema.activities).where(eq(schema.activities.action, 'paid'));
    expect(logged).toMatchObject([{ targetType: 'order', targetId: order!.id }]);

    expect(await entries('Popcorn Fridays 2026/2027', 'needsYou')).toEqual(['Ava']);
    await server().post(path(popcorn, 'pay')).set('X-Demo-User', ids.parentId).send({ options: { Flavour: 'Butter' } }).expect(409);
  });

  it('is not available outside demo mode', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule.create(db, { demoMode: false })] }).compile();
    const realApp = moduleRef.createNestApplication();
    await realApp.init();
    try {
      const giving = await fee('Gift of Giving 2026/2027', 'Ava');
      await request(realApp.getHttpServer()).post(path(giving, 'pay')).set('X-Demo-User', ids.parentId).send({}).expect(404);
    } finally {
      await realApp.close();
    }
  });
});
