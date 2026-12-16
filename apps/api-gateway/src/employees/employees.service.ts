import {
  AUTH_PATTERNS,
  AUTH_SERVICE,
  type AuthUser,
  EMPLOYEE_PATTERNS,
  EMPLOYEE_SERVICE,
  type EmployeeFields,
  type EmployeeRecord,
  isRpcErrorPayload,
  type Paginated,
  Role,
  type UserAccount,
} from '@dexa/shared';
import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { RpcClient } from '../common/rpc/rpc-client.service.js';
import type {
  CreateEmployeeRequestDto,
  ListEmployeesQueryDto,
  UpdateEmployeeRequestDto,
} from './dto/employee-request.dto.js';
import type { EmployeeDto } from './dto/employee-response.dto.js';
import { toEmployeeDto } from './employee-view.js';

export const CANNOT_DEACTIVATE_SELF = 'You cannot deactivate your own account';
export const CANNOT_DELETE_SELF = 'You cannot delete your own account';
export const CANNOT_CHANGE_OWN_ROLE = 'You cannot change your own role';

const isNotFound = (error: unknown) => isRpcErrorPayload(error) && error.statusCode === 404;

/**
 * Employee use cases for HR. An employee spans two services: master data in
 * employee-service and the login account in auth-service. There is no distributed
 * transaction, so every write follows the same saga-style pattern:
 *
 *   1. write employee-service
 *   2. write auth-service
 *   3. if (2) fails, undo (1) with a compensating call, then report the original error
 *
 * If a compensation itself fails, it is logged as needing manual cleanup and the
 * client still gets the original error.
 */
@Injectable()
export class EmployeesService {
  private readonly logger = new Logger(EmployeesService.name);

  constructor(
    private readonly rpc: RpcClient,
    @Inject(EMPLOYEE_SERVICE) private readonly employeeClient: ClientProxy,
    @Inject(AUTH_SERVICE) private readonly authClient: ClientProxy,
  ) {}

  async findAll(query: ListEmployeesQueryDto): Promise<Paginated<EmployeeDto>> {
    const page = await this.employees<Paginated<EmployeeRecord>>(EMPLOYEE_PATTERNS.FIND_ALL, {
      page: query.page,
      limit: query.limit,
      search: query.search || undefined,
      department: query.department || undefined,
      isActive: query.isActive === undefined ? undefined : query.isActive === 'true',
    });
    const accounts = await this.accountsFor(page.items.map((employee) => employee.id));
    return {
      items: page.items.map((employee) => toEmployeeDto(employee, accounts.get(employee.id))),
      meta: page.meta,
    };
  }

  async findOne(id: string): Promise<EmployeeDto> {
    const employee = await this.employees<EmployeeRecord>(EMPLOYEE_PATTERNS.FIND_ONE, { id });
    const accounts = await this.accountsFor([id]);
    return toEmployeeDto(employee, accounts.get(id));
  }

  listDepartments(): Promise<string[]> {
    return this.employees<string[]>(EMPLOYEE_PATTERNS.LIST_DEPARTMENTS, {});
  }

  async create(dto: CreateEmployeeRequestDto): Promise<EmployeeDto> {
    const { password, role = Role.EMPLOYEE, ...fields } = dto;
    const employee = await this.employees<EmployeeRecord>(EMPLOYEE_PATTERNS.CREATE, fields);

    let account: UserAccount;
    try {
      account = await this.auth<UserAccount>(AUTH_PATTERNS.CREATE_USER, {
        employeeId: employee.id,
        email: employee.email,
        password,
        role,
      });
    } catch (error) {
      // The employee was created a moment ago and nothing references it yet: remove it outright.
      await this.compensate(`remove employee ${employee.id} after failed account creation`, () =>
        this.employees(EMPLOYEE_PATTERNS.REMOVE_PERMANENTLY, { id: employee.id }),
      );
      throw error;
    }
    return toEmployeeDto(employee, account);
  }

  async update(id: string, dto: UpdateEmployeeRequestDto, actor: AuthUser): Promise<EmployeeDto> {
    const { role, password, ...changes } = dto;
    if (id === actor.employeeId && role && role !== actor.role) {
      throw new BadRequestException(CANNOT_CHANGE_OWN_ROLE);
    }

    const before = await this.employees<EmployeeRecord>(EMPLOYEE_PATTERNS.FIND_ONE, { id });
    const changedFields = Object.keys(changes).filter(
      (key) => changes[key as keyof EmployeeFields] !== undefined,
    ) as Array<keyof EmployeeFields>;
    const employee = changedFields.length
      ? await this.employees<EmployeeRecord>(EMPLOYEE_PATTERNS.UPDATE, { id, changes })
      : before;

    // The login email follows the employee email.
    const email = employee.email !== before.email ? employee.email : undefined;
    if (!email && !role && !password) {
      return toEmployeeDto(employee, (await this.accountsFor([id])).get(id));
    }

    try {
      const account = await this.auth<UserAccount>(AUTH_PATTERNS.UPDATE_USER, {
        employeeId: id,
        email,
        role,
        password,
      });
      return toEmployeeDto(employee, account);
    } catch (error) {
      if (changedFields.length) {
        const previous = Object.fromEntries(changedFields.map((key) => [key, before[key]]));
        await this.compensate(`revert employee ${id} after failed account update`, () =>
          this.employees(EMPLOYEE_PATTERNS.UPDATE, { id, changes: previous }),
        );
      }
      throw error;
    }
  }

  async setStatus(id: string, isActive: boolean, actor: AuthUser): Promise<EmployeeDto> {
    if (id === actor.employeeId && !isActive) {
      throw new BadRequestException(CANNOT_DEACTIVATE_SELF);
    }

    const before = await this.employees<EmployeeRecord>(EMPLOYEE_PATTERNS.FIND_ONE, { id });
    const employee = await this.employees<EmployeeRecord>(EMPLOYEE_PATTERNS.SET_STATUS, {
      id,
      isActive,
    });

    let account: UserAccount | null = null;
    try {
      account = await this.auth<UserAccount>(AUTH_PATTERNS.SET_USER_STATUS, {
        employeeId: id,
        isActive,
      });
    } catch (error) {
      // No login account means there is nothing to (de)activate on that side.
      if (!isNotFound(error)) {
        await this.compensate(`restore status of employee ${id}`, () =>
          this.employees(EMPLOYEE_PATTERNS.SET_STATUS, { id, isActive: before.isActive }),
        );
        throw error;
      }
    }
    return toEmployeeDto(employee, account);
  }

  /**
   * Soft delete: the employee disappears from HR lists and can no longer log in, but
   * the rows stay, so their attendance history keeps its name and the action can be undone.
   */
  async remove(id: string, actor: AuthUser): Promise<void> {
    if (id === actor.employeeId) throw new BadRequestException(CANNOT_DELETE_SELF);

    await this.employees(EMPLOYEE_PATTERNS.DELETE, { id });
    try {
      await this.auth(AUTH_PATTERNS.DELETE_USER, { employeeId: id });
    } catch (error) {
      if (isNotFound(error)) return;
      await this.compensate(`restore employee ${id} after failed account deletion`, () =>
        this.employees(EMPLOYEE_PATTERNS.RESTORE, { id }),
      );
      throw error;
    }
  }

  private async accountsFor(employeeIds: string[]): Promise<Map<string, UserAccount>> {
    if (employeeIds.length === 0) return new Map();
    const accounts = await this.auth<UserAccount[]>(AUTH_PATTERNS.FIND_USERS_BY_EMPLOYEE_IDS, {
      employeeIds,
    });
    return new Map(accounts.map((account) => [account.employeeId, account]));
  }

  private async compensate(description: string, action: () => Promise<unknown>): Promise<void> {
    try {
      await action();
      this.logger.warn(`Compensated: ${description}`);
    } catch (error) {
      this.logger.error(
        `COMPENSATION FAILED (${description}): data is inconsistent and needs manual cleanup`,
        error instanceof Error ? error.stack : JSON.stringify(error),
      );
    }
  }

  private employees<T = unknown>(pattern: string, payload: unknown): Promise<T> {
    return this.rpc.send<T>(this.employeeClient, pattern, payload);
  }

  private auth<T = unknown>(pattern: string, payload: unknown): Promise<T> {
    return this.rpc.send<T>(this.authClient, pattern, payload);
  }
}
