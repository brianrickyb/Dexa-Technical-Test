import type { LoggerService } from '@nestjs/common';
import { DEMO_EMPLOYEES } from '@dexa/shared/demo-data';
import type { DataSource } from 'typeorm';
import { Employee } from '../employees/employee.entity.js';

/** Inserts the demo employees (1 HR admin + 5 staff). Does nothing if any employee exists. */
export async function seedDemoEmployees(
  dataSource: DataSource,
  logger: Pick<LoggerService, 'log'>,
): Promise<void> {
  const employees = dataSource.getRepository(Employee);
  if ((await employees.count({ withDeleted: true })) > 0) {
    logger.log('employees table is not empty, skipping demo seed');
    return;
  }

  const rows = DEMO_EMPLOYEES.map((demo) =>
    employees.create({
      id: demo.id,
      employeeCode: demo.employeeCode,
      fullName: demo.fullName,
      email: demo.email,
      phone: demo.phone,
      department: demo.department,
      position: demo.position,
      joinDate: demo.joinDate,
      isActive: true,
    }),
  );
  await employees.save(rows);
  logger.log(`seeded ${rows.length} demo employees`);
}
