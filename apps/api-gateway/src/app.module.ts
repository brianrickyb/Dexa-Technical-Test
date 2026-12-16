import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AttendanceModule } from './attendance/attendance.module.js';
import { AuthModule } from './auth/auth.module.js';
import { EmployeesModule } from './employees/employees.module.js';
import { HealthModule } from './health/health.module.js';
import { MicroservicesModule } from './microservices/microservices.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true }),
    MicroservicesModule,
    AuthModule,
    EmployeesModule,
    AttendanceModule,
    HealthModule,
  ],
})
export class AppModule {}
