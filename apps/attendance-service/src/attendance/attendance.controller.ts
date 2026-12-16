import {
  ATTENDANCE_PATTERNS,
  type AttendanceRecord,
  type Paginated,
  type TodayAttendance,
} from '@dexa/shared';
import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { AttendanceService } from './attendance.service.js';
import {
  ClockInDto,
  EmployeeIdDto,
  IdDto,
  ListAttendanceDto,
} from './dto/attendance-requests.dto.js';

/** Read and create only: attendance cannot be edited or deleted through any pattern. */
@Controller()
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @MessagePattern(ATTENDANCE_PATTERNS.CLOCK_IN)
  clockIn(@Payload() dto: ClockInDto): Promise<AttendanceRecord> {
    return this.attendanceService.clockIn(dto);
  }

  @MessagePattern(ATTENDANCE_PATTERNS.FIND_TODAY)
  findToday(@Payload() { employeeId }: EmployeeIdDto): Promise<TodayAttendance> {
    return this.attendanceService.findToday(employeeId);
  }

  @MessagePattern(ATTENDANCE_PATTERNS.FIND_ALL)
  findAll(@Payload() dto: ListAttendanceDto): Promise<Paginated<AttendanceRecord>> {
    return this.attendanceService.findAll(dto);
  }

  @MessagePattern(ATTENDANCE_PATTERNS.FIND_ONE)
  findOne(@Payload() { id }: IdDto): Promise<AttendanceRecord> {
    return this.attendanceService.findOne(id);
  }
}
