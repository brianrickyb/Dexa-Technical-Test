import type { LoginPayload } from '@dexa/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginRequestDto implements LoginPayload {
  @ApiProperty({ example: 'budi.santoso@example.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'email must be a valid email address' })
  @MaxLength(191)
  email: string;

  @ApiProperty({ example: 'Employee@123' })
  @IsString()
  @MinLength(1, { message: 'password is required' })
  @MaxLength(128)
  password: string;
}
