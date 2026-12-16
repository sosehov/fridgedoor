import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Headers,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import type { Receipt } from '@fridgedoor/shared';
import { currentUserId } from '../current-user';
import { CONFIG, type AppConfig } from '../tokens';
import { FeesService } from './fees.service';

const uuid = new ParseUUIDPipe();

@Controller('api/fees/:feeId/students/:studentId')
export class FeesController {
  constructor(
    @Inject(FeesService) private readonly fees: FeesService,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Put('skip')
  @HttpCode(204)
  async skip(@Param('feeId', uuid) feeId: string, @Param('studentId', uuid) studentId: string, @Headers('x-demo-user') demoUser?: string) {
    await this.fees.setSkipped(currentUserId(this.config, demoUser), feeId, studentId, true);
  }

  @Delete('skip')
  @HttpCode(204)
  async unskip(@Param('feeId', uuid) feeId: string, @Param('studentId', uuid) studentId: string, @Headers('x-demo-user') demoUser?: string) {
    await this.fees.setSkipped(currentUserId(this.config, demoUser), feeId, studentId, false);
  }

  /** Demo mode only: a pretend payment that always succeeds. */
  @Post('pay')
  async pay(
    @Param('feeId', uuid) feeId: string,
    @Param('studentId', uuid) studentId: string,
    @Body() body: unknown,
    @Headers('x-demo-user') demoUser?: string,
  ): Promise<Receipt> {
    if (!this.config.demoMode) throw new NotFoundException();
    const options = (body as { options?: unknown } | undefined)?.options ?? {};
    const valid =
      typeof options === 'object' && options !== null && !Array.isArray(options) &&
      Object.values(options).every((v) => typeof v === 'string');
    if (!valid) throw new BadRequestException('options must map option names to choices.');
    return this.fees.payDemo(currentUserId(this.config, demoUser), feeId, studentId, options as Record<string, string>);
  }
}
