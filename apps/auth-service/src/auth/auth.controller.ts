import { AUTH_PATTERNS, type AuthUser, type LoginResult } from '@dexa/shared';
import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { VerifyTokenDto } from './dto/verify-token.dto.js';

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @MessagePattern(AUTH_PATTERNS.LOGIN)
  login(@Payload() dto: LoginDto): Promise<LoginResult> {
    return this.authService.login(dto);
  }

  @MessagePattern(AUTH_PATTERNS.VERIFY_TOKEN)
  verifyToken(@Payload() dto: VerifyTokenDto): Promise<AuthUser> {
    return this.authService.verifyToken(dto.token);
  }
}
