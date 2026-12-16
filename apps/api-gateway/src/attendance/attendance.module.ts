import { Module } from '@nestjs/common';
import { AttendanceController } from './attendance.controller.js';
import { AttendanceService } from './attendance.service.js';
import { PhotoStorage } from './photo-storage.service.js';

@Module({
  controllers: [AttendanceController],
  providers: [AttendanceService, PhotoStorage],
})
export class AttendanceModule {}
