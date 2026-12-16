import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createMemoryDb, seedDemo, type Db, type DemoIds } from '@fridgedoor/db';
import { AppModule } from './app.module';
import { configFromEnv } from './config';
import { HomeService } from './home/home.service';

describe('demo mode setting', () => {
  it('is on only when DEMO_MODE is exactly "true"', () => {
    expect(configFromEnv({ DEMO_MODE: 'true' }).demoMode).toBe(true);
    for (const value of [undefined, '', 'false', '1', 'yes', 'TRUE', ' true']) {
      expect(configFromEnv({ DEMO_MODE: value }).demoMode, `DEMO_MODE=${JSON.stringify(value)}`).toBe(false);
    }
  });
});

// The API as it starts when DEMO_MODE was forgotten: same settings code as main.ts.
describe('API started without DEMO_MODE', () => {
  const now = new Date('2026-12-03T12:00:00-05:00');
  let db: Db;
  let close: () => Promise<void>;
  let ids: DemoIds;
  let app: INestApplication;
  const server = () => request(app.getHttpServer());

  beforeAll(async () => {
    ({ db, close } = await createMemoryDb());
    ids = await seedDemo(db, now);
    const moduleRef = await Test.createTestingModule({ imports: [AppModule.create(db, configFromEnv({}))] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });
  afterAll(async () => {
    await app.close();
    await close();
  });

  it('refuses requests that name a demo user', async () => {
    await server().get('/api/home').set('X-Demo-User', ids.parentId).expect(401);
    await server().put('/api/posts/seen').set('X-Demo-User', ids.parentId).send({ postIds: [] }).expect(401);
  });

  it('does not list demo users', async () => {
    await server().get('/api/demo/users').expect(404);
  });

  it('has no pretend payments, and records nothing', async () => {
    const feed = await app.get(HomeService).getHome(ids.parentId, now);
    const popcorn = feed.needsYou.find((i) => i.title.startsWith('Popcorn') && i.children[0]?.name === 'Ava')!.fee!;
    await server()
      .post(`/api/fees/${popcorn.feeId}/students/${popcorn.studentId}/pay`)
      .set('X-Demo-User', ids.parentId)
      .send({ options: { Flavour: 'Butter' } })
      .expect(404);
    const after = await app.get(HomeService).getHome(ids.parentId, now);
    expect(after.needsYou.some((i) => i.fee?.feeId === popcorn.feeId && i.fee.studentId === popcorn.studentId)).toBe(true);
  });

  it('still answers the health check', async () => {
    await server().get('/api/health').expect(200);
  });
});
