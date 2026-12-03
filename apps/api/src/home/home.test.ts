import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createMemoryDb, seedDemo, type Db, type DemoIds } from '@fridgedoor/db';
import { AppModule } from '../app.module';
import { HomeService } from './home.service';

const now = new Date('2026-12-03T12:00:00');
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

describe('parent home screen (Maria: Ava in Grade 3, Leo in Grade 6)', () => {
  it('shows actions for her children, overdue first, including unpaid fees per child', async () => {
    const feed = await home.getHome(ids.parentId, now);
    expect(titles(feed.actionRequired)).toEqual([
      'Update your emergency contacts', // overdue
      'Field trip permission form', // due tomorrow
      'Gift of Giving 2026/2027', // Ava only: Leo's is paid
      'Popcorn Fridays 2026/2027', // Ava
      'Popcorn Fridays 2026/2027', // Leo
      'Grade 6 trip: Museum of Nature', // Leo only (grade 6)
    ]);
    const giving = feed.actionRequired.find((i) => i.title.startsWith('Gift'))!;
    expect(giving.children.map((c) => c.name)).toEqual(['Ava']);
    expect(giving.amountCents).toBe(200);
    expect(giving.amountMayVary).toBe(true);
  });

  it('shows the next 14 days of events under "Coming up"', async () => {
    const feed = await home.getHome(ids.parentId, now);
    expect(titles(feed.comingUp)).toEqual(['Winter concert', 'PA day: no school', 'Math unit test']);
  });

  it('never shows drafts or posts for classes her children are not in', async () => {
    const feed = await home.getHome(ids.parentId, now);
    const all = titles(Object.values(feed).flat());
    expect(all).not.toContain('Draft: pizza lunch volunteers');
    expect(all).not.toContain('Grade 1 reading buddies start Monday');
  });

  it('shows another family only their own children’s items', async () => {
    const feed = await home.getHome(ids.otherParentId, now);
    const all = titles(Object.values(feed).flat());
    expect(all).toContain('Grade 1 reading buddies start Monday');
    expect(all).not.toContain('Math unit test');
  });
});

describe('HTTP API', () => {
  it('marks a post done and undoes it', async () => {
    const before = await request(app.getHttpServer()).get('/api/home').set('X-Demo-User', ids.parentId).expect(200);
    const form = before.body.actionRequired.find((i: { title: string }) => i.title === 'Field trip permission form');

    await request(app.getHttpServer()).put(`/api/posts/${form.id}/done`).set('X-Demo-User', ids.parentId).expect(204);
    const after = await request(app.getHttpServer()).get('/api/home').set('X-Demo-User', ids.parentId).expect(200);
    expect(titles(after.body.actionRequired)).not.toContain('Field trip permission form');
    expect(titles(after.body.done)).toContain('Field trip permission form');

    await request(app.getHttpServer()).delete(`/api/posts/${form.id}/done`).set('X-Demo-User', ids.parentId).expect(204);
    const undone = await request(app.getHttpServer()).get('/api/home').set('X-Demo-User', ids.parentId).expect(200);
    expect(titles(undone.body.actionRequired)).toContain('Field trip permission form');
  });

  it('refuses to mark done a post the parent cannot see', async () => {
    const other = await home.getHome(ids.otherParentId, now);
    const grade1Post = other.everythingElse.find((i) => i.title.startsWith('Grade 1'))!;
    await request(app.getHttpServer()).put(`/api/posts/${grade1Post.id}/done`).set('X-Demo-User', ids.parentId).expect(404);
  });

  it('rejects requests without a demo user', async () => {
    await request(app.getHttpServer()).get('/api/home').expect(400);
  });
});
