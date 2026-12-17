import { Module, type DynamicModule } from '@nestjs/common';
import type { Db } from '@fridgedoor/db';
import { DemoController, HealthController } from './demo.controller';
import { FeesController } from './fees/fees.controller';
import { FeesService } from './fees/fees.service';
import { HomeController } from './home/home.controller';
import { HomeService } from './home/home.service';
import { TeacherPostsController } from './posts/teacher-posts.controller';
import { TeacherPostsService } from './posts/teacher-posts.service';
import { CONFIG, DB, type AppConfig } from './tokens';

@Module({})
export class AppModule {
  static create(db: Db, config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController, DemoController, HomeController, FeesController, TeacherPostsController],
      providers: [
        { provide: DB, useValue: db },
        { provide: CONFIG, useValue: config },
        HomeService,
        FeesService,
        TeacherPostsService,
      ],
    };
  }
}
