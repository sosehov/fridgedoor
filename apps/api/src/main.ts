import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NestFactory } from '@nestjs/core';
import { createDb, createMemoryDb, migrationsFolder, seedDemo } from '@fridgedoor/db';
import { AppModule } from './app.module';
import { configFromEnv } from './config';

const port = Number(process.env.API_PORT ?? 3000);
const config = configFromEnv(process.env);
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

  const app = await NestFactory.create(AppModule.create(db, config));
  app.enableShutdownHooks();
  await app.listen(port);
  console.log(`API on http://localhost:${port}/api/health${config.demoMode ? ' (demo mode)' : ''}`);
  if (!config.demoMode) {
    console.log('Demo mode is off, and sign-in is not built yet, so every request except /api/health will be refused. Use `pnpm dev`, or set DEMO_MODE=true.');
  }
}

bootstrap();
