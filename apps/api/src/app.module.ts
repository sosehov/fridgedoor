import { Module, type DynamicModule } from '@nestjs/common';
import type { Db } from '@fridgedoor/db';
import { DemoController, HealthController } from './demo.controller';
import { HomeController } from './home/home.controller';
import { HomeService } from './home/home.service';
import { CONFIG, DB, type AppConfig } from './tokens';

@Module({})
export class AppModule {
  static create(db: Db, config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController, DemoController, HomeController],
      providers: [
        { provide: DB, useValue: db },
        { provide: CONFIG, useValue: config },
        HomeService,
      ],
    };
  }
}
