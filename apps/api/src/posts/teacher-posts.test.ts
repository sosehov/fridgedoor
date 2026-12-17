import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { eq } from 'drizzle-orm';
import { createMemoryDb, schema, seedDemo, type Db, type DemoIds } from '@fridgedoor/db';
import type { TeacherPost } from '@fridgedoor/shared';
import { AppModule } from '../app.module';
import { HomeService } from '../home/home.service';

const now = new Date('2026-12-03T12:00:00-05:00');
let db: Db;
let close: () => Promise<void>;
let ids: DemoIds;
let app: INestApplication;
let home: HomeService;

beforeAll(async () => {
  ({ db, close } = await createMemoryDb());
  ids = await seedDemo(db, now);
  const moduleRef = await Test.createTestingModule({ imports: [AppModule.create(db, { demoMode: true })] }).compile();
  app = moduleRef.createNestApplication();
  await app.init();
  home = app.get(HomeService);
});
afterAll(async () => {
  await app.close();
  await close();
});

const as = (userId: string) => ({
  get: (path: string) => request(app.getHttpServer()).get(path).set('X-Demo-User', userId),
  post: (path: string, body: object) => request(app.getHttpServer()).post(path).set('X-Demo-User', userId).send(body),
  put: (path: string, body: object) => request(app.getHttpServer()).put(path).set('X-Demo-User', userId).send(body),
});
const draft = (overrides: object = {}) => ({
  type: 'action', title: 'Pizza lunch form', body: '', classIds: [ids.grade3Id], date: '2026-12-10', time: null, publish: false, ...overrides,
});
const homeTitles = async (userId: string) => {
  const h = await home.getHome(userId, now);
  return [...h.urgent, ...h.needsYou, ...h.done, ...h.comingUp, ...h.feed].map((i) => i.title);
};
const postRows = async (title: string) => db.select().from(schema.posts).where(eq(schema.posts.title, title));

describe('teacher classes', () => {
  it('lists only the classes the teacher teaches', async () => {
    const res = await as(ids.teacherChenId).get('/api/teacher/classes').expect(200);
    expect(res.body.map((c: { name: string }) => c.name)).toEqual(['Grade 1 · Room 4', 'Grade 3 · Room 12']);
  });

  it('is for teachers only', async () => {
    await as(ids.parentId).get('/api/teacher/classes').expect(403);
    await as(ids.officeId).get('/api/teacher/posts').expect(403);
  });
});

describe('teacher creates a typed post (US-04)', () => {
  it('publishes to several of her classes at once, and both families see it right away', async () => {
    const res = await as(ids.teacherChenId)
      .post('/api/teacher/posts', draft({ title: 'Winter concert forms', classIds: [ids.grade3Id, ids.grade1Id], publish: true }))
      .expect(201);
    expect(res.body).toMatchObject({ status: 'published', type: 'action', date: '2026-12-10', classNames: ['Grade 1 · Room 4', 'Grade 3 · Room 12'] });

    // Maria (Ava in Grade 3) and Sam (Noah in Grade 3, Mia in Grade 1).
    const maria = await home.getHome(ids.parentId, now);
    const forMaria = maria.needsYou.find((i) => i.title === 'Winter concert forms')!;
    expect(forMaria.children.map((c) => c.name)).toEqual(['Ava']);
    expect(forMaria.date).toBe('2026-12-11T04:59:00.000Z'); // 11:59 p.m. Toronto time on Dec 10
    const sam = await home.getHome(ids.otherParentId, now);
    expect(sam.needsYou.find((i) => i.title === 'Winter concert forms')!.children.map((c) => c.name).sort()).toEqual(['Mia', 'Noah']);
  });

  it('puts an event in Coming up, at the time on the school clock', async () => {
    await as(ids.teacherDuboisId)
      .post('/api/teacher/posts', draft({ type: 'event', title: 'Pyjama story time', classIds: [ids.kindergartenId], date: '2026-12-09', time: '18:30', publish: true }))
      .expect(201);
    const event = (await home.getHome(ids.parentId, now)).comingUp.find((i) => i.title === 'Pyjama story time')!;
    expect(event).toMatchObject({ date: '2026-12-09T23:30:00.000Z', allDay: false });
  });

  it('refuses a post to a class the teacher does not teach, and saves nothing', async () => {
    await as(ids.teacherPatelId).post('/api/teacher/posts', draft({ title: 'Not my class', classIds: [ids.grade3Id], publish: true })).expect(403);
    // One of hers and one that isn't: the whole post is refused.
    await as(ids.teacherChenId).post('/api/teacher/posts', draft({ title: 'Half mine', classIds: [ids.grade3Id, ids.grade6Id], publish: true })).expect(403);
    expect(await postRows('Not my class')).toEqual([]);
    expect(await postRows('Half mine')).toEqual([]);
    expect(await homeTitles(ids.parentId)).not.toContain('Not my class');
  });

  it('refuses parents and the office', async () => {
    await as(ids.parentId).post('/api/teacher/posts', draft({ title: 'From a parent', publish: true })).expect(403);
    await as(ids.officeId).post('/api/teacher/posts', draft({ title: 'From the office', publish: true })).expect(403);
    expect(await postRows('From a parent')).toEqual([]);
  });

  it('blocks publishing an Action required or Event without a date', async () => {
    const res = await as(ids.teacherChenId).post('/api/teacher/posts', draft({ title: 'No date', date: null, publish: true })).expect(400);
    expect(res.body.problems).toEqual(['date']);
    await as(ids.teacherChenId).post('/api/teacher/posts', draft({ type: 'event', title: 'No date', date: null, publish: true })).expect(400);
    await as(ids.teacherChenId).post('/api/teacher/posts', draft({ type: null, title: 'No type' })).expect(400);
    expect(await postRows('No date')).toEqual([]);
  });

  it('ignores settings teachers cannot choose (urgent, whole school, status)', async () => {
    const res = await as(ids.teacherChenId)
      .post('/api/teacher/posts', draft({ type: 'info', title: 'Sneaky', date: null, publish: true, urgent: true, wholeSchool: true, status: 'archived' }))
      .expect(201);
    const [row] = await postRows('Sneaky');
    expect(row).toMatchObject({ urgent: false, status: 'published' });
    const audience = await db.select().from(schema.postAudiences).where(eq(schema.postAudiences.postId, res.body.id));
    expect(audience).toMatchObject([{ classId: ids.grade3Id, wholeSchool: false }]);
  });

  it('records who published what, and whether the nudge was declined', async () => {
    const res = await as(ids.teacherChenId)
      .post('/api/teacher/posts', draft({ type: 'info', title: 'Sign up for the bake sale', date: null, publish: true, nudgeDeclined: true }))
      .expect(201);
    const [logged] = await db.select().from(schema.activities).where(eq(schema.activities.targetId, res.body.id));
    expect(logged).toMatchObject({ actorUserId: ids.teacherChenId, action: 'published', targetType: 'post' });
    expect(logged!.details).toEqual({ type: 'info', classIds: [ids.grade3Id], nudgeDeclined: true });
  });
});

describe('drafts', () => {
  let saved: TeacherPost;

  it('are saved unfinished, and never shown to parents', async () => {
    const res = await as(ids.teacherChenId).post('/api/teacher/posts', draft({ title: 'Draft: field trip', date: null })).expect(201);
    saved = res.body;
    expect(saved).toMatchObject({ status: 'draft', date: null, publishedAt: null });
    expect(await homeTitles(ids.parentId)).not.toContain('Draft: field trip');
    expect(await homeTitles(ids.otherParentId)).not.toContain('Draft: field trip');
    const mine = await as(ids.teacherChenId).get('/api/teacher/posts').expect(200);
    expect(mine.body.map((p: TeacherPost) => p.title)).toContain('Draft: field trip');
  });

  it('can only be changed or published by their author', async () => {
    await as(ids.teacherPatelId).put(`/api/teacher/posts/${saved.id}`, draft({ title: 'Taken over', classIds: [ids.grade6Id], publish: true })).expect(404);
    await as(ids.parentId).put(`/api/teacher/posts/${saved.id}`, draft({ publish: true })).expect(403);
    const patelsPosts = await as(ids.teacherPatelId).get('/api/teacher/posts').expect(200);
    expect(patelsPosts.body.map((p: TeacherPost) => p.title)).not.toContain('Draft: field trip');
  });

  it('cannot be moved to a class that is not hers', async () => {
    await as(ids.teacherChenId).put(`/api/teacher/posts/${saved.id}`, draft({ title: 'Draft: field trip', classIds: [ids.kindergartenId] })).expect(403);
  });

  it('appear for parents once published', async () => {
    const res = await as(ids.teacherChenId)
      .put(`/api/teacher/posts/${saved.id}`, draft({ title: 'Field trip form', date: '2026-12-11', publish: true }))
      .expect(200);
    expect(res.body).toMatchObject({ status: 'published', date: '2026-12-11' });
    expect(await homeTitles(ids.parentId)).toContain('Field trip form');
    const actions = await db.select().from(schema.activities).where(eq(schema.activities.targetId, saved.id));
    expect(actions.map((a) => a.action)).toEqual(['drafted', 'published']);
  });

  it('once published, are not changed here (changing dates is US-06)', async () => {
    await as(ids.teacherChenId).put(`/api/teacher/posts/${saved.id}`, draft({ title: 'Changed', publish: true })).expect(409);
  });
});
