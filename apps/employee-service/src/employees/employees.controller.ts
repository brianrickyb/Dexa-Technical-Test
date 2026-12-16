import { EMPLOYEE_PATTERNS, type EmployeeRecord, type Paginated } from '@dexa/shared';
import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { CreateEmployeeDto } from './dto/employee-fields.dto.js';
import {
  IdDto,
  IdsDto,
  ListEmployeesDto,
  SetEmployeeStatusDto,
  UpdateEmployeeDto,
} from './dto/employee-requests.dto.js';
import { EmployeesService } from './employees.service.js';

@Controller()
export class EmployeesController {
  constructor(private readonly employeesService: EmployeesService) {}

  @MessagePattern(EMPLOYEE_PATTERNS.CREATE)
  create(@Payload() dto: CreateEmployeeDto): Promise<EmployeeRecord> {
    return this.employeesService.create(dto);
  }

  @MessagePattern(EMPLOYEE_PATTERNS.FIND_ALL)
  findAll(@Payload() dto: ListEmployeesDto): Promise<Paginated<EmployeeRecord>> {
    return this.employeesService.findAll(dto);
  }

  @MessagePattern(EMPLOYEE_PATTERNS.FIND_ONE)
  findOne(@Payload() { id }: IdDto): Promise<EmployeeRecord> {
    return this.employeesService.findOne(id);
  }

  @MessagePattern(EMPLOYEE_PATTERNS.FIND_BY_IDS)
  findByIds(@Payload() { ids }: IdsDto): Promise<EmployeeRecord[]> {
    return this.employeesService.findByIds(ids);
  }

  @MessagePattern(EMPLOYEE_PATTERNS.UPDATE)
  update(@Payload() { id, changes }: UpdateEmployeeDto): Promise<EmployeeRecord> {
    return this.employeesService.update(id, changes);
  }

  @MessagePattern(EMPLOYEE_PATTERNS.SET_STATUS)
  setStatus(@Payload() { id, isActive }: SetEmployeeStatusDto): Promise<EmployeeRecord> {
    return this.employeesService.setStatus(id, isActive);
  }

  @MessagePattern(EMPLOYEE_PATTERNS.DELETE)
  async delete(@Payload() { id }: IdDto): Promise<{ deleted: true }> {
    await this.employeesService.softDelete(id);
    return { deleted: true };
  }

  @MessagePattern(EMPLOYEE_PATTERNS.RESTORE)
  restore(@Payload() { id }: IdDto): Promise<EmployeeRecord> {
    return this.employeesService.restore(id);
  }

  @MessagePattern(EMPLOYEE_PATTERNS.REMOVE_PERMANENTLY)
  async removePermanently(@Payload() { id }: IdDto): Promise<{ removed: true }> {
    await this.employeesService.removePermanently(id);
    return { removed: true };
  }

  @MessagePattern(EMPLOYEE_PATTERNS.LIST_DEPARTMENTS)
  listDepartments(): Promise<string[]> {
    return this.employeesService.listDepartments();
  }
}
