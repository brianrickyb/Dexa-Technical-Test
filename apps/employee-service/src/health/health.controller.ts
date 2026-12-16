import { EMPLOYEE_PATTERNS, createPingResponse, type PingResponse } from '@dexa/shared';
import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';

@Controller()
export class HealthController {
  @MessagePattern(EMPLOYEE_PATTERNS.PING)
  ping(): PingResponse {
    return createPingResponse('employee-service');
  }
}
