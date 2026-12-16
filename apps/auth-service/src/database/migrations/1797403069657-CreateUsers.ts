import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUsers1797403069657 implements MigrationInterface {
  name = 'CreateUsers1797403069657';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE \`users\` (\`id\` varchar(36) NOT NULL, \`employee_id\` char(36) NOT NULL, \`email\` varchar(191) NOT NULL, \`password_hash\` varchar(60) NOT NULL, \`role\` enum ('EMPLOYEE', 'HR_ADMIN') NOT NULL DEFAULT 'EMPLOYEE', \`is_active\` tinyint NOT NULL DEFAULT 1, \`last_login_at\` datetime NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`deleted_at\` datetime(6) NULL, UNIQUE INDEX \`UQ_users_employee_id\` (\`employee_id\`), UNIQUE INDEX \`UQ_users_email\` (\`email\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX \`UQ_users_email\` ON \`users\``);
    await queryRunner.query(`DROP INDEX \`UQ_users_employee_id\` ON \`users\``);
    await queryRunner.query(`DROP TABLE \`users\``);
  }
}
