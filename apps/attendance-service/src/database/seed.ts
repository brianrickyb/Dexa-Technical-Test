import dataSource from './data-source.js';
import { seedDemoAttendance } from './demo-seed.js';

// `npm run seed -w @dexa/attendance-service`: applies pending migrations, then seeds.
await dataSource.initialize();
try {
  await dataSource.runMigrations();
  await seedDemoAttendance(dataSource, console);
} finally {
  await dataSource.destroy();
}
