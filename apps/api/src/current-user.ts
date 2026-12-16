import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import type { AppConfig } from './tokens';

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Works out who is making the request.
 * For now only demo mode exists: the web app sends the chosen demo user's id
 * in the X-Demo-User header. Real sign-in replaces this later.
 */
export function currentUserId(config: AppConfig, demoUserHeader: string | undefined): string {
  if (!config.demoMode) {
    throw new UnauthorizedException('Sign-in is not implemented yet. Run with DEMO_MODE=true.');
  }
  if (!demoUserHeader || !UUID.test(demoUserHeader)) {
    throw new BadRequestException('Missing or invalid X-Demo-User header.');
  }
  return demoUserHeader;
}
