import { AUTH_PATTERNS, type UserAccount } from '@dexa/shared';
import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import {
  CreateUserDto,
  EmployeeIdDto,
  EmployeeIdsDto,
  SetUserStatusDto,
  UpdateUserDto,
} from './dto/user-requests.dto.js';
import { UsersService } from './users.service.js';

@Controller()
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @MessagePattern(AUTH_PATTERNS.CREATE_USER)
  create(@Payload() dto: CreateUserDto): Promise<UserAccount> {
    return this.usersService.create(dto);
  }

  @MessagePattern(AUTH_PATTERNS.UPDATE_USER)
  update(@Payload() dto: UpdateUserDto): Promise<UserAccount> {
    return this.usersService.update(dto);
  }

  @MessagePattern(AUTH_PATTERNS.SET_USER_STATUS)
  setStatus(@Payload() { employeeId, isActive }: SetUserStatusDto): Promise<UserAccount> {
    return this.usersService.setStatus(employeeId, isActive);
  }

  @MessagePattern(AUTH_PATTERNS.DELETE_USER)
  async delete(@Payload() { employeeId }: EmployeeIdDto): Promise<{ deleted: true }> {
    await this.usersService.softDelete(employeeId);
    return { deleted: true };
  }

  @MessagePattern(AUTH_PATTERNS.RESTORE_USER)
  restore(@Payload() { employeeId }: EmployeeIdDto): Promise<UserAccount> {
    return this.usersService.restore(employeeId);
  }

  @MessagePattern(AUTH_PATTERNS.FIND_USERS_BY_EMPLOYEE_IDS)
  findByEmployeeIds(@Payload() { employeeIds }: EmployeeIdsDto): Promise<UserAccount[]> {
    return this.usersService.findByEmployeeIds(employeeIds);
  }
}
