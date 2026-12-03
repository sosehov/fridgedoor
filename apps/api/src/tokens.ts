/** Injection tokens. We inject by token (not by type) so the code runs under tsx and vitest. */
export const DB = Symbol('DB');
export const CONFIG = Symbol('CONFIG');

export interface AppConfig {
  /** Lets anyone act as a demo user via the X-Demo-User header. Never enable with real data. */
  demoMode: boolean;
}
