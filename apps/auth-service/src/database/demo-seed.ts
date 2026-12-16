import type { LoggerService } from '@nestjs/common';
import { DEMO_EMPLOYEES } from '@dexa/shared/demo-data';
import bcrypt from 'bcryptjs';
import type { DataSource } from 'typeorm';
import { User } from '../users/user.entity.js';

/** Inserts the demo login accounts. Does nothing if any user already exists. */
export async function seedDemoUsers(
  dataSource: DataSource,
  logger: Pick<LoggerService, 'log'>,
  bcryptRounds = 10,
): Promise<void> {
  const users = dataSource.getRepository(User);
  if ((await users.count({ withDeleted: true })) > 0) {
    logger.log('users table is not empty, skipping demo seed');
    return;
  }

  const rows = await Promise.all(
    DEMO_EMPLOYEES.map(async (employee) =>
      users.create({
        employeeId: employee.id,
        email: employee.email,
        passwordHash: await bcrypt.hash(employee.password, bcryptRounds),
        role: employee.role,
        isActive: true,
      }),
    ),
  );
  await users.save(rows);
  logger.log(`seeded ${rows.length} demo users`);
}
