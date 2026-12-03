import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NestFactory } from '@nestjs/core';
import { createDb, createMemoryDb, migrationsFolder, seedDemo } from '@fridgedoor/db';
import { AppModule } from './app.module';

const port = Number(process.env.API_PORT ?? 3000);
const demoMode = process.env.DEMO_MODE !== 'false';
// The production build copies migrations next to main.js; in development they live in packages/db.
const bundledMigrations = fileURLToPath(new URL('./migrations', import.meta.url));
const migrations = existsSync(bundledMigrations) ? bundledMigrations : migrationsFolder;

async function bootstrap() {
  let db;
  if (process.env.DATABASE_URL) {
    db = createDb(process.env.DATABASE_URL).db;
  } else {
    // No database configured: run with a temporary in-memory one, filled with demo data.
    db = (await createMemoryDb(migrations)).db;
    await seedDemo(db);
    console.log('No DATABASE_URL: using an in-memory database with demo data.');
  }

  const app = await NestFactory.create(AppModule.create(db, { demoMode }));
  app.enableShutdownHooks();
  await app.listen(port);
  console.log(`API on http://localhost:${port}/api/health${demoMode ? ' (demo mode)' : ''}`);
}

bootstrap();
