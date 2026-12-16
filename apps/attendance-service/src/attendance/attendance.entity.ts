import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * One WFH clock-in. The unique (employee_id, attendance_date) index is the final
 * guard for "one attendance per employee per day", even under concurrent requests.
 * `employeeId` refers to employee_db.employees.id (another service: no foreign key).
 */
@Entity('attendances')
@Index('UQ_attendances_employee_date', ['employeeId', 'attendanceDate'], { unique: true })
@Index('IDX_attendances_date', ['attendanceDate'])
export class Attendance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'employee_id', type: 'char', length: 36 })
  employeeId: string;

  /** Working day in Asia/Jakarta, YYYY-MM-DD. Derived server-side from clockInAt. */
  @Column({ name: 'attendance_date', type: 'date' })
  attendanceDate: string;

  /** Server time of the clock-in (stored as UTC). */
  @Column({ name: 'clock_in_at', type: 'datetime' })
  clockInAt: Date;

  /** Path of the proof photo relative to the gateway's upload directory. */
  @Column({ name: 'photo_path', type: 'varchar', length: 255 })
  photoPath: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  notes: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}
