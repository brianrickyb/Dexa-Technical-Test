import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DemoSeeder } from './demo-seeder.js';
import { buildDataSourceOptions } from './options.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...buildDataSourceOptions((key) => config.get<string>(key)),
        // Each service owns its schema and brings it up to date on boot.
        migrationsRun: true,
      }),
    }),
  ],
  providers: [DemoSeeder],
})
export class DatabaseModule {}
