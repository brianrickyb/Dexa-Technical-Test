import {
  ATTENDANCE_PATTERNS,
  ATTENDANCE_SERVICE,
  AUTH_PATTERNS,
  AUTH_SERVICE,
  EMPLOYEE_PATTERNS,
  EMPLOYEE_SERVICE,
  type PingResponse,
} from '@dexa/shared';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import type { HealthDto, ServiceHealthDto } from './health.dto.js';

const DEFAULT_PING_TIMEOUT_MS = 2000;

/**
 * Turns a transport error into readable text. A refused connect to `localhost` is an
 * AggregateError (one attempt per resolved address) whose own message is empty.
 */
function describeError(error: unknown): string {
  if (error instanceof AggregateError && error.errors.length > 0) {
    return error.errors.map(describeError).join('; ');
  }
  if (error instanceof Error) {
    const code = (error as NodeJS.ErrnoException).code;
    return error.message || code || error.name;
  }
  return String(error);
}

@Injectable()
export class HealthService {
  private readonly pingTimeoutMs: number;

  constructor(
    @Inject(AUTH_SERVICE) private readonly authClient: ClientProxy,
    @Inject(EMPLOYEE_SERVICE) private readonly employeeClient: ClientProxy,
    @Inject(ATTENDANCE_SERVICE) private readonly attendanceClient: ClientProxy,
    config: ConfigService,
  ) {
    this.pingTimeoutMs = Number(config.get('HEALTH_PING_TIMEOUT_MS', DEFAULT_PING_TIMEOUT_MS));
  }

  /** Pings every microservice over TCP in parallel. */
  async check(): Promise<HealthDto> {
    const services = await Promise.all([
      this.ping('auth-service', this.authClient, AUTH_PATTERNS.PING),
      this.ping('employee-service', this.employeeClient, EMPLOYEE_PATTERNS.PING),
      this.ping('attendance-service', this.attendanceClient, ATTENDANCE_PATTERNS.PING),
    ]);

    return {
      status: services.every((s) => s.status === 'up') ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      services,
    };
  }

  private async ping(
    name: string,
    client: ClientProxy,
    pattern: string,
  ): Promise<ServiceHealthDto> {
    const startedAt = Date.now();
    try {
      await firstValueFrom(
        client.send<PingResponse>(pattern, {}).pipe(timeout(this.pingTimeoutMs)),
      );
      return { name, status: 'up', latencyMs: Date.now() - startedAt };
    } catch (error) {
      return {
        name,
        status: 'down',
        latencyMs: Date.now() - startedAt,
        error: describeError(error),
      };
    }
  }
}
