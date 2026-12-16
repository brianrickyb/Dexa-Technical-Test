import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { CreateEmployeeDto } from './dto/employee-fields.dto.js';
import type { Employee } from './employee.entity.js';
import { CODE_TAKEN, EMAIL_TAKEN, EmployeesService } from './employees.service.js';

const dto: CreateEmployeeDto = {
  fullName: 'Putri Maharani',
  email: 'putri@example.com',
  department: 'Engineering',
  position: 'Frontend Engineer',
  joinDate: '2026-12-01',
};

const duplicate = (index: string) =>
  Object.assign(new Error(`Duplicate entry for key '${index}'`), {
    code: 'ER_DUP_ENTRY',
    sqlMessage: `Duplicate entry 'x' for key 'employees.${index}'`,
  });

function setup({ maxCode = 6 }: { maxCode?: number } = {}) {
  const saved: Employee[] = [];
  const repo = {
    exists: vi.fn(async () => false),
    create: vi.fn((data: Partial<Employee>) => ({ ...data }) as Employee),
    save: vi.fn(async (employee: Employee) => {
      const row = {
        id: 'new-id',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        ...employee,
      } as Employee;
      saved.push(row);
      return row;
    }),
    createQueryBuilder: vi.fn(() => {
      const qb = {
        withDeleted: () => qb,
        select: () => qb,
        where: () => qb,
        getRawOne: async () => ({ max: String(maxCode) }),
      };
      return qb;
    }),
    findOneBy: vi.fn(async () => null),
    softDelete: vi.fn(async () => ({ affected: 0 })),
  };
  const service = new EmployeesService(repo as unknown as Repository<Employee>);
  return { service, repo, saved };
}

describe('EmployeesService', () => {
  it('generates the next EMP-#### code when none is given', async () => {
    const { service } = setup({ maxCode: 6 });
    const created = await service.create(dto);
    expect(created.employeeCode).toBe('EMP-0007');
    expect(created.isActive).toBe(true);
  });

  it('keeps an explicit employee code', async () => {
    const { service } = setup();
    const created = await service.create({ ...dto, employeeCode: 'CONTRACT-01' });
    expect(created.employeeCode).toBe('CONTRACT-01');
  });

  it('rejects an email that is already used (including by deleted employees)', async () => {
    const { service, repo } = setup();
    repo.exists.mockResolvedValueOnce(true);
    await expect(service.create(dto)).rejects.toThrow(new ConflictException(EMAIL_TAKEN));
    expect(repo.exists).toHaveBeenCalledWith({ where: { email: dto.email }, withDeleted: true });
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('retries with a fresh code when a concurrent create took the generated one', async () => {
    const { service, repo } = setup();
    repo.save.mockRejectedValueOnce(duplicate('UQ_employees_employee_code'));
    const created = await service.create(dto);
    expect(repo.save).toHaveBeenCalledTimes(2);
    expect(created.employeeCode).toBe('EMP-0007');
  });

  it('gives up with 409 after repeated code collisions', async () => {
    const { service, repo } = setup();
    repo.save.mockRejectedValue(duplicate('UQ_employees_employee_code'));
    await expect(service.create(dto)).rejects.toThrow(CODE_TAKEN);
    expect(repo.save).toHaveBeenCalledTimes(3);
  });

  it('maps an email race lost at the unique index to 409', async () => {
    const { service, repo } = setup();
    repo.save.mockRejectedValueOnce(duplicate('UQ_employees_email'));
    await expect(service.create(dto)).rejects.toThrow(EMAIL_TAKEN);
  });

  it('404s for unknown employees', async () => {
    const { service } = setup();
    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
    await expect(service.softDelete('missing')).rejects.toThrow(NotFoundException);
  });
});
