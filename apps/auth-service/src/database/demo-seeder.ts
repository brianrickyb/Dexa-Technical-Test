import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { seedDemoUsers } from './demo-seed.js';

/** Seeds demo data on startup when SEED_DEMO_DATA=true (migrations have already run by now). */
@Injectable()
export class DemoSeeder implements OnApplicationBootstrap {
  private readonly logger = new Logger(DemoSeeder.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.config.get('SEED_DEMO_DATA') !== 'true') return;
    await seedDemoUsers(this.dataSource, this.logger, Number(this.config.get('BCRYPT_ROUNDS', 10)));
  }
}
