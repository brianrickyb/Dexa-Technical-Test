import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from './options.js';

// Entry point for the TypeORM CLI and the seed script (compiled: dist/database/data-source.js).
if (existsSync('.env')) process.loadEnvFile('.env');

export default new DataSource(buildDataSourceOptions((key) => process.env[key]));
