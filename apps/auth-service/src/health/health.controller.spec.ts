import { Test } from '@nestjs/testing';
import { HealthController } from './health.controller.js';

describe('HealthController (auth-service)', () => {
  let controller: HealthController;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
    }).compile();
    controller = moduleRef.get(HealthController);
  });

  it('answers ping with its own service name', () => {
    const reply = controller.ping();
    expect(reply.service).toBe('auth-service');
    expect(reply.status).toBe('ok');
    expect(Number.isNaN(Date.parse(reply.timestamp))).toBe(false);
  });
});
