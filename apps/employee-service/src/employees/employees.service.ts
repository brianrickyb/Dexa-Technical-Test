import {
  buildPageMeta,
  DEFAULT_PAGE_SIZE,
  type EmployeeRecord,
  type Paginated,
} from '@dexa/shared';
import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { CreateEmployeeDto, EmployeeChangesDto } from './dto/employee-fields.dto.js';
import type { ListEmployeesDto } from './dto/employee-requests.dto.js';
import { Employee } from './employee.entity.js';
import { toEmployeeRecord } from './employee.mapper.js';

export const EMAIL_TAKEN = 'This email is already used by another employee';
export const CODE_TAKEN = 'This employee code is already in use';
export const EMPLOYEE_NOT_FOUND = 'Employee not found';

const CODE_PREFIX = 'EMP-';
const CODE_GENERATION_ATTEMPTS = 3;

function isDuplicateKey(error: unknown, indexName?: string): boolean {
  const err = error as { code?: string; sqlMessage?: string; message?: string } | null;
  if (err?.code !== 'ER_DUP_ENTRY') return false;
  return !indexName || `${err.sqlMessage ?? err.message}`.includes(indexName);
}

/** Escapes LIKE wildcards so a search for "50%" matches the literal text. */
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

@Injectable()
export class EmployeesService {
  private readonly logger = new Logger(EmployeesService.name);

  constructor(@InjectRepository(Employee) private readonly employees: Repository<Employee>) {}

  async create(dto: CreateEmployeeDto): Promise<EmployeeRecord> {
    await this.assertEmailAvailable(dto.email);
    if (dto.employeeCode) await this.assertCodeAvailable(dto.employeeCode);

    // A generated code can collide with a concurrent create; the unique index catches it and we retry.
    for (let attempt = 1; ; attempt++) {
      const employeeCode = dto.employeeCode ?? (await this.nextEmployeeCode());
      try {
        const saved = await this.employees.save(
          this.employees.create({ ...dto, phone: dto.phone ?? null, employeeCode, isActive: true }),
        );
        return toEmployeeRecord(saved);
      } catch (error) {
        if (isDuplicateKey(error, 'UQ_employees_email')) throw new ConflictException(EMAIL_TAKEN);
        if (isDuplicateKey(error, 'UQ_employees_employee_code')) {
          if (dto.employeeCode || attempt >= CODE_GENERATION_ATTEMPTS) {
            throw new ConflictException(CODE_TAKEN);
          }
          this.logger.warn(`generated code ${employeeCode} was taken, retrying`);
          continue;
        }
        throw error;
      }
    }
  }

  async findAll(query: ListEmployeesDto): Promise<Paginated<EmployeeRecord>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? DEFAULT_PAGE_SIZE;

    const qb = this.employees.createQueryBuilder('employee');
    const search = query.search?.trim();
    if (search) {
      // The column collation (utf8mb4_unicode_ci) makes LIKE case-insensitive.
      qb.andWhere(
        '(employee.fullName LIKE :search OR employee.email LIKE :search OR employee.employeeCode LIKE :search)',
        { search: `%${escapeLike(search)}%` },
      );
    }
    if (query.department) {
      qb.andWhere('employee.department = :department', { department: query.department });
    }
    if (query.isActive !== undefined) {
      qb.andWhere('employee.isActive = :isActive', { isActive: query.isActive });
    }

    const [rows, total] = await qb
      .orderBy('employee.fullName', 'ASC')
      .addOrderBy('employee.employeeCode', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { items: rows.map(toEmployeeRecord), meta: buildPageMeta(page, limit, total) };
  }

  async findOne(id: string): Promise<EmployeeRecord> {
    return toEmployeeRecord(await this.getOrFail(id));
  }

  /** Includes soft-deleted employees: attendance history still needs their names. */
  async findByIds(ids: string[]): Promise<EmployeeRecord[]> {
    if (ids.length === 0) return [];
    const rows = await this.employees
      .createQueryBuilder('employee')
      .withDeleted()
      .where('employee.id IN (:...ids)', { ids: [...new Set(ids)] })
      .getMany();
    return rows.map(toEmployeeRecord);
  }

  async update(id: string, changes: EmployeeChangesDto): Promise<EmployeeRecord> {
    const employee = await this.getOrFail(id);
    if (changes.email && changes.email !== employee.email) {
      await this.assertEmailAvailable(changes.email);
    }

    const defined = Object.fromEntries(
      Object.entries(changes).filter(([, value]) => value !== undefined),
    );
    this.employees.merge(employee, defined);
    try {
      return toEmployeeRecord(await this.employees.save(employee));
    } catch (error) {
      if (isDuplicateKey(error, 'UQ_employees_email')) throw new ConflictException(EMAIL_TAKEN);
      throw error;
    }
  }

  async setStatus(id: string, isActive: boolean): Promise<EmployeeRecord> {
    const employee = await this.getOrFail(id);
    employee.isActive = isActive;
    return toEmployeeRecord(await this.employees.save(employee));
  }

  async softDelete(id: string): Promise<void> {
    const result = await this.employees.softDelete({ id });
    if (!result.affected) throw new NotFoundException(EMPLOYEE_NOT_FOUND);
  }

  async restore(id: string): Promise<EmployeeRecord> {
    const result = await this.employees.restore({ id });
    if (!result.affected) throw new NotFoundException(EMPLOYEE_NOT_FOUND);
    return this.findOne(id);
  }

  /** Compensation only (see EMPLOYEE_PATTERNS.REMOVE_PERMANENTLY). */
  async removePermanently(id: string): Promise<void> {
    await this.employees.delete({ id });
  }

  async listDepartments(): Promise<string[]> {
    const rows = await this.employees
      .createQueryBuilder('employee')
      .select('DISTINCT employee.department', 'department')
      .orderBy('department', 'ASC')
      .getRawMany<{ department: string }>();
    return rows.map((row) => row.department);
  }

  private async getOrFail(id: string): Promise<Employee> {
    const employee = await this.employees.findOneBy({ id });
    if (!employee) throw new NotFoundException(EMPLOYEE_NOT_FOUND);
    return employee;
  }

  /** Soft-deleted employees keep their email (the unique index covers them too). */
  private async assertEmailAvailable(email: string): Promise<void> {
    const exists = await this.employees.exists({ where: { email }, withDeleted: true });
    if (exists) throw new ConflictException(EMAIL_TAKEN);
  }

  private async assertCodeAvailable(employeeCode: string): Promise<void> {
    const exists = await this.employees.exists({ where: { employeeCode }, withDeleted: true });
    if (exists) throw new ConflictException(CODE_TAKEN);
  }

  /** EMP-0001, EMP-0002, ... (numbering continues past soft-deleted employees). */
  private async nextEmployeeCode(): Promise<string> {
    const row = await this.employees
      .createQueryBuilder('employee')
      .withDeleted()
      .select(
        `MAX(CAST(SUBSTRING(employee.employee_code, ${CODE_PREFIX.length + 1}) AS UNSIGNED))`,
        'max',
      )
      .where('employee.employee_code REGEXP :pattern', { pattern: `^${CODE_PREFIX}[0-9]+$` })
      .getRawOne<{ max: string | number | null }>();
    const next = Number(row?.max ?? 0) + 1;
    return `${CODE_PREFIX}${String(next).padStart(4, '0')}`;
  }
}
