import { BadRequestException, Body, Controller, Get, Headers, Inject, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { POST_TYPES, type PostType, type TeacherClass, type TeacherPost } from '@fridgedoor/shared';
import { currentUserId, UUID } from '../current-user';
import { CONFIG, type AppConfig } from '../tokens';
import { TeacherPostsService, type SavePost } from './teacher-posts.service';

@Controller('api/teacher')
export class TeacherPostsController {
  constructor(
    @Inject(TeacherPostsService) private readonly posts: TeacherPostsService,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Get('classes')
  async classes(@Headers('x-demo-user') demoUser?: string): Promise<TeacherClass[]> {
    const mine = await this.posts.classes(currentUserId(this.config, demoUser));
    return mine.map(({ id, name }) => ({ id, name }));
  }

  @Get('posts')
  list(@Headers('x-demo-user') demoUser?: string): Promise<TeacherPost[]> {
    return this.posts.list(currentUserId(this.config, demoUser));
  }

  @Post('posts')
  create(@Body() body: unknown, @Headers('x-demo-user') demoUser?: string): Promise<TeacherPost> {
    const userId = currentUserId(this.config, demoUser);
    return this.posts.create(userId, parse(body));
  }

  @Put('posts/:id')
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
    @Headers('x-demo-user') demoUser?: string,
  ): Promise<TeacherPost> {
    const userId = currentUserId(this.config, demoUser);
    return this.posts.update(userId, id, parse(body));
  }
}

/**
 * Checks the shape of what the form sent. The rules (date required, own
 * classes only…) are checked by the service. Anything else in the body, such
 * as "urgent", "wholeSchool" or a status, is ignored: teachers can't set those.
 */
function parse(body: unknown): SavePost {
  const b = (body ?? {}) as Record<string, unknown>;
  const str = (v: unknown, name: string) => {
    if (typeof v !== 'string') throw new BadRequestException(`${name} must be text.`);
    return v;
  };
  const optional = (v: unknown, name: string) => (v === null || v === undefined ? null : str(v, name));
  const bool = (v: unknown, name: string) => {
    if (v !== undefined && typeof v !== 'boolean') throw new BadRequestException(`${name} must be true or false.`);
    return v === true;
  };
  if (b.type !== null && !POST_TYPES.includes(b.type as PostType)) throw new BadRequestException('Unknown post type.');
  if (!Array.isArray(b.classIds) || b.classIds.length > 50 || !b.classIds.every((id) => typeof id === 'string' && UUID.test(id))) {
    throw new BadRequestException('classIds must be a list of class ids.');
  }
  return {
    type: b.type as PostType | null,
    title: str(b.title, 'title'),
    body: optional(b.body, 'body') ?? '',
    classIds: b.classIds as string[],
    date: optional(b.date, 'date'),
    time: optional(b.time, 'time'),
    publish: bool(b.publish, 'publish'),
    nudgeDeclined: bool(b.nudgeDeclined, 'nudgeDeclined'),
  };
}
