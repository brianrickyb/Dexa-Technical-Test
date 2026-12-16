import type { CreateEmployeePayload, EmployeeFields } from '@dexa/shared';
import { PartialType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class EmployeeFieldsDto implements EmployeeFields {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  fullName: string;

  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(191)
  email: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() || null : value))
  @IsOptional()
  @ValidateIf((_dto, value) => value !== null)
  @Matches(/^\+?[0-9][0-9\s-]{5,28}$/, { message: 'phone must be a valid phone number' })
  phone?: string | null;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  department: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  position: string;

  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'joinDate must be a date (YYYY-MM-DD)' })
  joinDate: string;
}

export class CreateEmployeeDto extends EmployeeFieldsDto implements CreateEmployeePayload {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsOptional()
  @Matches(/^[A-Z0-9-]{3,20}$/, {
    message: 'employeeCode must be 3-20 characters: letters, digits or "-"',
  })
  employeeCode?: string;
}

export class EmployeeChangesDto extends PartialType(EmployeeFieldsDto) {}
