import type { AuthUser, LoginResult } from '@dexa/shared';
import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity.js';
import type { LoginDto } from './dto/login.dto.js';
import type { JwtPayload } from './jwt-payload.js';

export const INVALID_CREDENTIALS = 'Invalid email or password';
export const ACCOUNT_DEACTIVATED = 'Your account has been deactivated. Please contact HR.';
export const INVALID_SESSION = 'Your session is invalid or has expired. Please log in again.';

/**
 * Compared against when the email is unknown, so a login attempt costs one bcrypt
 * comparison either way and response time does not reveal which emails exist.
 */
const DUMMY_HASH = bcrypt.hashSync(randomUUID(), 10);

export function toAuthUser(user: User): AuthUser {
  return { id: user.id, employeeId: user.employeeId, email: user.email, role: user.role };
}

@Injectable()
export class AuthService {
  private readonly expiresInSeconds: number;

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    this.expiresInSeconds = Number(config.get('JWT_EXPIRES_IN_SECONDS', 28800));
  }

  async login({ email, password }: LoginDto): Promise<LoginResult> {
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: email.trim().toLowerCase() })
      .getOne();

    const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !passwordMatches) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    // Checked only after the password, so the message never confirms an account to a stranger.
    if (!user.isActive) {
      throw new ForbiddenException(ACCOUNT_DEACTIVATED);
    }

    await this.users.update(user.id, { lastLoginAt: new Date() });

    const payload: JwtPayload = {
      sub: user.id,
      employeeId: user.employeeId,
      email: user.email,
      role: user.role,
    };
    return {
      accessToken: await this.jwt.signAsync(payload),
      tokenType: 'Bearer',
      expiresIn: this.expiresInSeconds,
      user: toAuthUser(user),
    };
  }

  /**
   * Validates signature and expiry, then re-reads the user so that a deactivated or
   * deleted account loses access immediately instead of when its token expires.
   */
  async verifyToken(token: string): Promise<AuthUser> {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException(INVALID_SESSION);
    }

    const user = await this.users.findOneBy({ id: payload.sub });
    if (!user || !user.isActive) {
      throw new UnauthorizedException(INVALID_SESSION);
    }
    return toAuthUser(user);
  }
}
