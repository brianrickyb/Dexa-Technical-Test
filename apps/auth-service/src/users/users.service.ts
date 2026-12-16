import type { UserAccount } from '@dexa/shared';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { In, Repository } from 'typeorm';
import type { CreateUserDto, UpdateUserDto } from './dto/user-requests.dto.js';
import { User } from './user.entity.js';

export const ACCOUNT_EMAIL_TAKEN = 'A login account with this email already exists';
export const ACCOUNT_EXISTS = 'This employee already has a login account';
export const ACCOUNT_NOT_FOUND = 'Login account not found';

export function toUserAccount(user: User): UserAccount {
  return {
    id: user.id,
    employeeId: user.employeeId,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
  };
}

/** Login accounts, keyed by the employee they belong to. Called by the gateway only. */
@Injectable()
export class UsersService {
  private readonly bcryptRounds: number;

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    config: ConfigService,
  ) {
    this.bcryptRounds = Number(config.get('BCRYPT_ROUNDS', 10));
  }

  async create(dto: CreateUserDto): Promise<UserAccount> {
    if (await this.users.exists({ where: { employeeId: dto.employeeId }, withDeleted: true })) {
      throw new ConflictException(ACCOUNT_EXISTS);
    }
    await this.assertEmailAvailable(dto.email);

    const user = await this.users.save(
      this.users.create({
        employeeId: dto.employeeId,
        email: dto.email,
        passwordHash: await bcrypt.hash(dto.password, this.bcryptRounds),
        role: dto.role,
        isActive: true,
      }),
    );
    return toUserAccount(user);
  }

  async update({ employeeId, email, role, password }: UpdateUserDto): Promise<UserAccount> {
    const user = await this.getByEmployeeId(employeeId);
    if (email && email !== user.email) {
      await this.assertEmailAvailable(email);
      user.email = email;
    }
    if (role) user.role = role;
    if (password) user.passwordHash = await bcrypt.hash(password, this.bcryptRounds);
    return toUserAccount(await this.users.save(user));
  }

  async setStatus(employeeId: string, isActive: boolean): Promise<UserAccount> {
    const user = await this.getByEmployeeId(employeeId);
    user.isActive = isActive;
    return toUserAccount(await this.users.save(user));
  }

  /** Soft delete: the row stays (audit, undo) but the account can no longer log in. */
  async softDelete(employeeId: string): Promise<void> {
    const result = await this.users.softDelete({ employeeId });
    if (!result.affected) throw new NotFoundException(ACCOUNT_NOT_FOUND);
  }

  async restore(employeeId: string): Promise<UserAccount> {
    const result = await this.users.restore({ employeeId });
    if (!result.affected) throw new NotFoundException(ACCOUNT_NOT_FOUND);
    return toUserAccount(await this.getByEmployeeId(employeeId));
  }

  async findByEmployeeIds(employeeIds: string[]): Promise<UserAccount[]> {
    if (employeeIds.length === 0) return [];
    const users = await this.users.findBy({ employeeId: In([...new Set(employeeIds)]) });
    return users.map(toUserAccount);
  }

  private async getByEmployeeId(employeeId: string): Promise<User> {
    const user = await this.users.findOneBy({ employeeId });
    if (!user) throw new NotFoundException(ACCOUNT_NOT_FOUND);
    return user;
  }

  private async assertEmailAvailable(email: string): Promise<void> {
    if (await this.users.exists({ where: { email }, withDeleted: true })) {
      throw new ConflictException(ACCOUNT_EMAIL_TAKEN);
    }
  }
}
