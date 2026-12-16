import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ServiceHealthDto {
  @ApiProperty({ example: 'auth-service' })
  name: string;

  @ApiProperty({ enum: ['up', 'down'] })
  status: 'up' | 'down';

  @ApiProperty({ example: 4, description: 'Round-trip time of the TCP ping in ms' })
  latencyMs: number;

  @ApiPropertyOptional({ example: 'connect ECONNREFUSED 127.0.0.1:4001' })
  error?: string;
}

export class HealthDto {
  @ApiProperty({ enum: ['ok', 'degraded'] })
  status: 'ok' | 'degraded';

  @ApiProperty({ example: '2026-12-16T08:00:00.000Z' })
  timestamp: string;

  @ApiProperty({ type: [ServiceHealthDto] })
  services: ServiceHealthDto[];
}
