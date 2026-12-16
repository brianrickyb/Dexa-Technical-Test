import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAttendances1797403082908 implements MigrationInterface {
  name = 'CreateAttendances1797403082908';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE \`attendances\` (\`id\` varchar(36) NOT NULL, \`employee_id\` char(36) NOT NULL, \`attendance_date\` date NOT NULL, \`clock_in_at\` datetime NOT NULL, \`photo_path\` varchar(255) NOT NULL, \`notes\` varchar(500) NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_attendances_date\` (\`attendance_date\`), UNIQUE INDEX \`UQ_attendances_employee_date\` (\`employee_id\`, \`attendance_date\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX \`UQ_attendances_employee_date\` ON \`attendances\``);
    await queryRunner.query(`DROP INDEX \`IDX_attendances_date\` ON \`attendances\``);
    await queryRunner.query(`DROP TABLE \`attendances\``);
  }
}
