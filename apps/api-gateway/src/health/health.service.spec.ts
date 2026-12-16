import {
  ATTENDANCE_PATTERNS,
  ATTENDANCE_SERVICE,
  AUTH_PATTERNS,
  AUTH_SERVICE,
  EMPLOYEE_SERVICE,
} from '@dexa/shared';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { NEVER, of, throwError } from 'rxjs';
import { HealthService } from './health.service.js';

const upClient = () => ({ send: vi.fn(() => of({ status: 'ok' })) });

describe('HealthService', () => {
  async function createService(clients: Record<string, { send: ReturnType<typeof vi.fn> }>) {
    const moduleRef = await Test.createTestingModule({
      providers: [
        HealthService,
        { provide: AUTH_SERVICE, useValue: clients.auth },
        { provide: EMPLOYEE_SERVICE, useValue: clients.employee },
        { provide: ATTENDANCE_SERVICE, useValue: clients.attendance },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string, fallback: unknown) =>
              key === 'HEALTH_PING_TIMEOUT_MS' ? 50 : fallback,
          },
        },
      ],
    }).compile();
    return moduleRef.get(HealthService);
  }

  it('reports ok when every service answers its ping pattern', async () => {
    const clients = { auth: upClient(), employee: upClient(), attendance: upClient() };
    const service = await createService(clients);

    const health = await service.check();

    expect(health.status).toBe('ok');
    expect(health.services.map((s) => s.status)).toEqual(['up', 'up', 'up']);
    expect(clients.auth.send).toHaveBeenCalledWith(AUTH_PATTERNS.PING, {});
    expect(clients.attendance.send).toHaveBeenCalledWith(ATTENDANCE_PATTERNS.PING, {});
  });

  it('reports degraded with the error when a service is unreachable or silent', async () => {
    const service = await createService({
      auth: upClient(),
      employee: {
        send: vi.fn(() =>
          throwError(() => new AggregateError([new Error('connect ECONNREFUSED ::1:4002')], '')),
        ),
      },
      attendance: { send: vi.fn(() => NEVER) },
    });

    const health = await service.check();

    expect(health.status).toBe('degraded');
    const [auth, employee, attendance] = health.services;
    expect(auth.status).toBe('up');
    expect(employee).toMatchObject({ status: 'down', error: 'connect ECONNREFUSED ::1:4002' });
    expect(attendance.status).toBe('down');
  });
});
