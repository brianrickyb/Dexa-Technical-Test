import { ATTENDANCE_NOTES_MAX_LENGTH, isIsoDate } from '@dexa/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, MaxLength, ValidateBy } from 'class-validator';
import { PageQueryDto } from '../../common/dto/page.dto.js';

const IsIsoDate = (field: string) =>
  ValidateBy({
    name: 'isIsoDate',
    validator: {
      validate: (value: unknown) => typeof value === 'string' && isIsoDate(value),
      defaultMessage: () => `${field} must be a valid date (YYYY-MM-DD)`,
    },
  });

/** Text fields of the multipart clock-in form. The photo is handled by Multer. */
export class ClockInRequestDto {
  @ApiPropertyOptional({
    maxLength: ATTENDANCE_NOTES_MAX_LENGTH,
    example: 'Working on sprint tasks',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() || undefined : value))
  @IsOptional()
  @IsString()
  @MaxLength(ATTENDANCE_NOTES_MAX_LENGTH)
  notes?: string;
}

export class DateRangeQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ format: 'date', example: '2026-12-01', description: 'Inclusive' })
  @IsOptional()
  @IsIsoDate('from')
  from?: string;

  @ApiPropertyOptional({ format: 'date', example: '2026-12-31', description: 'Inclusive' })
  @IsOptional()
  @IsIsoDate('to')
  to?: string;
}

export class AttendanceQueryDto extends DateRangeQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Only this employee' })
  @IsOptional()
  @IsUUID('all', { message: 'employeeId must be a valid id' })
  employeeId?: string;
}
