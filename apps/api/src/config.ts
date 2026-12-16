import type { AppConfig } from './tokens';

/**
 * Reads the API's settings from environment variables.
 *
 * Demo mode lets anyone act as any user and use pretend payments, so it is on
 * only when DEMO_MODE is exactly "true". Missing, empty, "false", "1" or a
 * typo all leave it off: a forgotten setting must never open the door.
 * `pnpm dev` turns it on (see dev.ts).
 */
export function configFromEnv(env: Record<string, string | undefined>): AppConfig {
  return { demoMode: env.DEMO_MODE === 'true' };
}
