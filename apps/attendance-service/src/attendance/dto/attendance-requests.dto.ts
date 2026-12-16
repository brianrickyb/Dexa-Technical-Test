import {
  ATTENDANCE_NOTES_MAX_LENGTH,
  type ClockInPayload,
  type EmployeeIdPayload,
  type IdPayload,
  type ListAttendancePayload,
  MAX_PAGE_SIZE,
} from '@dexa/shared';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class ClockInDto implements ClockInPayload {
  @IsUUID()
  employeeId: string;

  /** Relative path inside the upload directory, e.g. 2026/12/<uuid>.jpg. */
  @IsString()
  @MaxLength(255)
  @Matches(/^(?!.*\.\.)[A-Za-z0-9][A-Za-z0-9/_.-]*$/, { message: 'photoPath is not a valid path' })
  photoPath: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() || null : value))
  @IsString()
  @MaxLength(ATTENDANCE_NOTES_MAX_LENGTH)
  notes?: string | null;
}

export class EmployeeIdDto implements EmployeeIdPayload {
  @IsUUID()
  employeeId: string;
}

export class IdDto implements IdPayload {
  @IsUUID()
  id: string;
}

export class ListAttendanceDto implements ListAttendancePayload {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsUUID('all', { each: true })
  employeeIds?: string[];

  @IsOptional()
  @Matches(ISO_DATE, { message: 'from must be a date (YYYY-MM-DD)' })
  from?: string;

  @IsOptional()
  @Matches(ISO_DATE, { message: 'to must be a date (YYYY-MM-DD)' })
  to?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit?: number;
}
