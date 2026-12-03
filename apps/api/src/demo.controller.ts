import { Controller, Get, Inject, NotFoundException } from '@nestjs/common';
import { schema as s, type Db } from '@fridgedoor/db';
import { CONFIG, DB, type AppConfig } from './tokens';

/** Lists demo users so the web app can offer "View as…". Only in demo mode. */
@Controller('api/demo')
export class DemoController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Get('users')
  async users() {
    if (!this.config.demoMode) throw new NotFoundException();
    const users = await this.db.select({ id: s.users.id, name: s.users.name }).from(s.users);
    const roles = await this.db.select({ userId: s.roles.userId, role: s.roles.role }).from(s.roles);
    const guardians = await this.db.select({ userId: s.guardianLinks.userId }).from(s.guardianLinks);
    return users.map((u) => ({
      ...u,
      roles: [
        ...(guardians.some((g) => g.userId === u.id) ? ['parent'] : []),
        ...roles.filter((r) => r.userId === u.id).map((r) => r.role),
      ],
    }));
  }
}

@Controller('api')
export class HealthController {
  @Get('health')
  health() {
    return { status: 'ok' };
  }
}
