import type { LoginPayload } from '@dexa/shared';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto implements LoginPayload {
  @IsEmail()
  @MaxLength(191)
  email: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password: string;
}
