import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEmployees1797403077393 implements MigrationInterface {
  name = 'CreateEmployees1797403077393';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE \`employees\` (\`id\` varchar(36) NOT NULL, \`employee_code\` varchar(20) NOT NULL, \`full_name\` varchar(150) NOT NULL, \`email\` varchar(191) NOT NULL, \`phone\` varchar(30) NULL, \`department\` varchar(100) NOT NULL, \`position\` varchar(100) NOT NULL, \`join_date\` date NOT NULL, \`is_active\` tinyint NOT NULL DEFAULT 1, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`deleted_at\` datetime(6) NULL, UNIQUE INDEX \`UQ_employees_employee_code\` (\`employee_code\`), UNIQUE INDEX \`UQ_employees_email\` (\`email\`), INDEX \`IDX_employees_department\` (\`department\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX \`IDX_employees_department\` ON \`employees\``);
    await queryRunner.query(`DROP INDEX \`UQ_employees_email\` ON \`employees\``);
    await queryRunner.query(`DROP INDEX \`UQ_employees_employee_code\` ON \`employees\``);
    await queryRunner.query(`DROP TABLE \`employees\``);
  }
}
