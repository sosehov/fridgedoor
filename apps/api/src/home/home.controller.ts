import { BadRequestException, Body, Controller, Delete, Get, Headers, HttpCode, Inject, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import type { HomeFeed } from '@fridgedoor/shared';
import { currentUserId, UUID } from '../current-user';
import { CONFIG, type AppConfig } from '../tokens';
import { HomeService } from './home.service';

@Controller('api')
export class HomeController {
  constructor(
    @Inject(HomeService) private readonly home: HomeService,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Get('home')
  getHome(@Headers('x-demo-user') demoUser?: string): Promise<HomeFeed> {
    return this.home.getHome(currentUserId(this.config, demoUser));
  }

  /** The parent opened the class feed: these posts are no longer new. */
  @Put('posts/seen')
  @HttpCode(204)
  async markSeen(@Body() body: unknown, @Headers('x-demo-user') demoUser?: string) {
    const postIds = (body as { postIds?: unknown } | undefined)?.postIds;
    if (!Array.isArray(postIds) || postIds.length > 1000 || !postIds.every((id) => typeof id === 'string' && UUID.test(id))) {
      throw new BadRequestException('postIds must be a list of post ids.');
    }
    await this.home.markSeen(currentUserId(this.config, demoUser), postIds);
  }

  @Put('posts/:id/done')
  @HttpCode(204)
  async markDone(@Param('id', new ParseUUIDPipe()) id: string, @Headers('x-demo-user') demoUser?: string) {
    await this.home.setDone(currentUserId(this.config, demoUser), id, true);
  }

  @Delete('posts/:id/done')
  @HttpCode(204)
  async unmarkDone(@Param('id', new ParseUUIDPipe()) id: string, @Headers('x-demo-user') demoUser?: string) {
    await this.home.setDone(currentUserId(this.config, demoUser), id, false);
  }
}
