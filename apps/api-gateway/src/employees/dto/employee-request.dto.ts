import { Role } from '@dexa/shared';
import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { PageQueryDto } from '../../common/dto/page.dto.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

// Decorators run bottom-up and stopAtFirstError keeps the first failure, so the most
// basic rule ("is required") sits closest to the property.

/** Login password rules: 8-72 characters (bcrypt limit) with at least one letter and one digit. */
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
const PASSWORD_MESSAGE =
  'password must be 8-72 characters and contain at least one letter and one number';

export class CreateEmployeeRequestDto {
  @ApiPropertyOptional({
    example: 'EMP-0007',
    description: 'Generated as the next EMP-#### when omitted',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() || undefined : value,
  )
  @IsOptional()
  @Matches(/^[A-Z0-9-]{3,20}$/, {
    message: 'employeeCode must be 3-20 characters: letters, digits or "-"',
  })
  employeeCode?: string;

  @ApiProperty({ example: 'Putri Maharani', maxLength: 150 })
  @Transform(trim)
  @MaxLength(150)
  @IsString()
  @IsNotEmpty({ message: 'fullName is required' })
  fullName: string;

  @ApiProperty({ example: 'putri.maharani@example.com', description: 'Also the login email' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @MaxLength(191)
  @IsEmail({}, { message: 'email must be a valid email address' })
  email: string;

  @ApiPropertyOptional({ example: '+62 812-3456-7890', nullable: true })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() || null : value))
  @IsOptional()
  @ValidateIf((_dto, value) => value !== null)
  @Matches(/^\+?[0-9][0-9\s-]{5,28}$/, { message: 'phone must be a valid phone number' })
  phone?: string | null;

  @ApiProperty({ example: 'Engineering', maxLength: 100 })
  @Transform(trim)
  @MaxLength(100)
  @IsString()
  @IsNotEmpty({ message: 'department is required' })
  department: string;

  @ApiProperty({ example: 'Frontend Engineer', maxLength: 100 })
  @Transform(trim)
  @MaxLength(100)
  @IsString()
  @IsNotEmpty({ message: 'position is required' })
  position: string;

  @ApiProperty({ example: '2026-12-01', format: 'date' })
  @IsISO8601({ strict: true }, { message: 'joinDate must be a valid date (YYYY-MM-DD)' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'joinDate must be a valid date (YYYY-MM-DD)' })
  joinDate: string;

  @ApiProperty({ example: 'Welcome@2026', description: 'Initial login password' })
  @IsString()
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  password: string;

  @ApiPropertyOptional({ enum: Role, enumName: 'Role', default: Role.EMPLOYEE })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;
}

export class UpdateEmployeeRequestDto extends PartialType(
  OmitType(CreateEmployeeRequestDto, ['employeeCode', 'password'] as const),
) {
  @ApiPropertyOptional({ description: 'Set a new login password (HR reset)' })
  @IsOptional()
  @IsString()
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  password?: string;
}

export class UpdateEmployeeStatusDto {
  @ApiProperty({ description: 'false = deactivated: the employee can no longer log in' })
  @IsBoolean()
  isActive: boolean;
}

export class ListEmployeesQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: 'Name, email or employee code contains' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ example: 'Engineering' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  department?: string;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @IsIn(['true', 'false'], { message: 'isActive must be true or false' })
  isActive?: 'true' | 'false';
}
