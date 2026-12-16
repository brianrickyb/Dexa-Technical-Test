import type { LoginResult } from '@dexa/shared';
import { ApiProperty } from '@nestjs/swagger';
import { AuthUserDto } from './auth-user.dto.js';

export class LoginResponseDto implements LoginResult {
  @ApiProperty({ description: 'JWT to send as `Authorization: Bearer <token>`' })
  accessToken: string;

  @ApiProperty({ enum: ['Bearer'] })
  tokenType: 'Bearer';

  @ApiProperty({ example: 28800, description: 'Token lifetime in seconds' })
  expiresIn: number;

  @ApiProperty({ type: AuthUserDto })
  user: AuthUserDto;
}
