/**
 * Entry point for `pnpm dev` only (not part of the production build): turns
 * demo mode on for local development, unless DEMO_MODE is already set.
 * Done here rather than as `DEMO_MODE=true tsx …` so it also works on Windows.
 */
process.env.DEMO_MODE ??= 'true';
await import('./main');

export {};
