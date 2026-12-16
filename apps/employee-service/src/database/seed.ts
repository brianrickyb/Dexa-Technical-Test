import dataSource from './data-source.js';
import { seedDemoEmployees } from './demo-seed.js';

// `npm run seed -w @dexa/employee-service`: applies pending migrations, then seeds.
await dataSource.initialize();
try {
  await dataSource.runMigrations();
  await seedDemoEmployees(dataSource, console);
} finally {
  await dataSource.destroy();
}
