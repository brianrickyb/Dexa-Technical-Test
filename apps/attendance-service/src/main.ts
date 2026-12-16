import 'reflect-metadata';
import { RpcErrorFilter } from '@dexa/shared';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { type AsyncMicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app.module.js';

const DEFAULT_PORT = 4003;

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createMicroservice<AsyncMicroserviceOptions>(AppModule, {
    inject: [ConfigService],
    useFactory: (config: ConfigService) => ({
      transport: Transport.TCP,
      options: {
        host: config.get<string>('TCP_HOST', '0.0.0.0'),
        port: Number(config.get('TCP_PORT', DEFAULT_PORT)),
      },
    }),
  });
  // Payloads are validated here as well as at the gateway: each service owns its input contract.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  // Thrown exceptions become { statusCode, error, message } for the gateway to map back to HTTP.
  app.useGlobalFilters(new RpcErrorFilter());
  app.enableShutdownHooks();
  await app.listen();
  Logger.log('attendance-service is listening for TCP messages', 'Bootstrap');
}

await bootstrap();
