import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PageMetaDto } from '../../common/dto/page.dto.js';

export class AttendanceEmployeeDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'EMP-0002' })
  employeeCode: string;

  @ApiProperty({ example: 'Budi Santoso' })
  fullName: string;

  @ApiProperty({ example: 'Engineering' })
  department: string;

  @ApiProperty({ description: 'The employee was deleted after this attendance was recorded' })
  deleted: boolean;
}

export class AttendanceDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  employeeId: string;

  @ApiProperty({ format: 'date', example: '2026-12-16', description: 'Working day (Asia/Jakarta)' })
  attendanceDate: string;

  @ApiProperty({ format: 'date-time', description: 'Server time of the clock-in (UTC)' })
  clockInAt: string;

  @ApiProperty({ nullable: true, type: String })
  notes: string | null;

  @ApiProperty({
    example: '/api/attendance/2b9.../photo',
    description: 'Authorized endpoint for the proof photo (send the bearer token)',
  })
  photoUrl: string;

  @ApiPropertyOptional({ type: AttendanceEmployeeDto, nullable: true })
  employee?: AttendanceEmployeeDto | null;
}

export class TodayAttendanceDto {
  @ApiProperty({ format: 'date', description: "Today's date in Asia/Jakarta per the server" })
  date: string;

  @ApiProperty({ format: 'date-time', description: 'Current server time' })
  serverTime: string;

  @ApiProperty()
  attended: boolean;

  @ApiProperty({ type: AttendanceDto, nullable: true })
  attendance: AttendanceDto | null;
}

export class PaginatedAttendanceDto {
  @ApiProperty({ type: [AttendanceDto] })
  items: AttendanceDto[];

  @ApiProperty({ type: PageMetaDto })
  meta: PageMetaDto;
}
