import {
  type CreateUserPayload,
  type EmployeeIdPayload,
  type EmployeeIdsPayload,
  Role,
  type SetUserStatusPayload,
  type UpdateUserPayload,
} from '@dexa/shared';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class EmployeeIdDto implements EmployeeIdPayload {
  @IsUUID()
  employeeId: string;
}

export class EmployeeIdsDto implements EmployeeIdsPayload {
  @IsArray()
  @ArrayMaxSize(500)
  @IsUUID('all', { each: true })
  employeeIds: string[];
}

export class CreateUserDto implements CreateUserPayload {
  @IsUUID()
  employeeId: string;

  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(191)
  email: string;

  /** Strength rules are enforced at the gateway; here only sane bounds. */
  @IsString()
  @MinLength(8)
  @MaxLength(72) // bcrypt ignores bytes past 72
  password: string;

  @IsEnum(Role)
  role: Role;
}

export class UpdateUserDto implements UpdateUserPayload {
  @IsUUID()
  employeeId: string;

  @IsOptional()
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(191)
  email?: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password?: string;
}

export class SetUserStatusDto implements SetUserStatusPayload {
  @IsUUID()
  employeeId: string;

  @IsBoolean()
  isActive: boolean;
}
