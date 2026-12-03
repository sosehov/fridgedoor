import { Controller, Delete, Get, Headers, HttpCode, Inject, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import type { HomeFeed } from '@fridgedoor/shared';
import { currentUserId } from '../current-user';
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
