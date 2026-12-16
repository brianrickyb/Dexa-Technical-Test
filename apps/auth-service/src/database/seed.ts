import dataSource from './data-source.js';
import { seedDemoUsers } from './demo-seed.js';

// `npm run seed -w @dexa/auth-service`: applies pending migrations, then seeds.
await dataSource.initialize();
try {
  await dataSource.runMigrations();
  await seedDemoUsers(dataSource, console, Number(process.env.BCRYPT_ROUNDS ?? 10));
} finally {
  await dataSource.destroy();
}
