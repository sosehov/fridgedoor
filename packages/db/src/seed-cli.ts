import { createDb } from './client';
import { seedDemo } from './seed';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set. See .env.example.');
  process.exit(1);
}
const { db, close } = createDb(url);
const ids = await seedDemo(db);
console.log('Demo data added. Demo parent:', ids.parentEmail);
await close();
