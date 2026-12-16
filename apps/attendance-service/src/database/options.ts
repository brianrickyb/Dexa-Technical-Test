import type { DataSourceOptions } from 'typeorm';
import { CreateAttendances1797403082908 } from './migrations/1797403082908-CreateAttendances.js';
import { Attendance } from '../attendance/attendance.entity.js';

type EnvGetter = (key: string) => string | undefined;

/**
 * TypeORM options, shared by the Nest app (values from ConfigService) and the
 * TypeORM CLI / seed script (values from process.env).
 *
 * `synchronize` is off: the schema only changes through the migrations below.
 * `timezone: 'Z'` makes the driver read and write DATETIME values as UTC.
 *
 * The connection uses TLS. MySQL 8.4 authenticates with caching_sha2_password,
 * which over plain TCP needs an RSA key exchange; TLS avoids that and encrypts
 * traffic too. MySQL's auto-generated certificate is self-signed, so it is only
 * verified when DB_SSL_VERIFY=true (use that with a CA-signed cert outside dev).
 */
export function buildDataSourceOptions(env: EnvGetter): DataSourceOptions {
  const password = env('DB_PASSWORD');
  if (!password) throw new Error('DB_PASSWORD is not set');

  return {
    type: 'mysql',
    host: env('DB_HOST') ?? 'localhost',
    port: Number(env('DB_PORT') ?? 3307),
    username: env('DB_USERNAME') ?? 'attendance_svc',
    password,
    database: env('DB_NAME') ?? 'attendance_db',
    entities: [Attendance],
    // Listed explicitly (no glob): works the same from src, dist and inside the Docker image.
    migrations: [CreateAttendances1797403082908],
    migrationsTableName: 'migrations',
    synchronize: false,
    timezone: 'Z',
    charset: 'utf8mb4_unicode_ci',
    ssl: { rejectUnauthorized: env('DB_SSL_VERIFY') === 'true' },
    logging: env('DB_LOGGING') === 'true',
  };
}
