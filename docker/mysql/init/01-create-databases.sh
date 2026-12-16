#!/bin/bash
# Runs once, on the first start of an empty MySQL data volume.
#
# Database-per-service: each microservice gets its own schema and its own MySQL
# user, and that user can only touch its own schema. No service can read another
# service's tables, so cross-service joins are impossible by construction.

mysql --protocol=socket -uroot -p"${MYSQL_ROOT_PASSWORD}" <<-EOSQL
  CREATE DATABASE IF NOT EXISTS auth_db       CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  CREATE DATABASE IF NOT EXISTS employee_db   CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  CREATE DATABASE IF NOT EXISTS attendance_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  CREATE USER IF NOT EXISTS 'auth_svc'@'%'       IDENTIFIED BY '${AUTH_DB_PASSWORD}';
  CREATE USER IF NOT EXISTS 'employee_svc'@'%'   IDENTIFIED BY '${EMPLOYEE_DB_PASSWORD}';
  CREATE USER IF NOT EXISTS 'attendance_svc'@'%' IDENTIFIED BY '${ATTENDANCE_DB_PASSWORD}';

  GRANT ALL PRIVILEGES ON auth_db.*       TO 'auth_svc'@'%';
  GRANT ALL PRIVILEGES ON employee_db.*   TO 'employee_svc'@'%';
  GRANT ALL PRIVILEGES ON attendance_db.* TO 'attendance_svc'@'%';
  FLUSH PRIVILEGES;
EOSQL
