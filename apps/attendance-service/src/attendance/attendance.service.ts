import {
  alreadyClockedInMessage,
  type AttendanceRecord,
  buildPageMeta,
  DEFAULT_PAGE_SIZE,
  type Paginated,
  type TodayAttendance,
  toJakartaDate,
} from '@dexa/shared';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Attendance } from './attendance.entity.js';
import { toAttendanceRecord } from './attendance.mapper.js';
import { CLOCK, type Clock } from './clock.js';
import type { ClockInDto, ListAttendanceDto } from './dto/attendance-requests.dto.js';

export const ATTENDANCE_NOT_FOUND = 'Attendance record not found';

function isDuplicateKey(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'ER_DUP_ENTRY';
}

@Injectable()
export class AttendanceService {
  constructor(
    @InjectRepository(Attendance) private readonly attendances: Repository<Attendance>,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * Business rules for a WFH clock-in:
   *  - the time is this server's clock, never a value from the request;
   *  - the attendance date is that time's calendar day in Asia/Jakarta;
   *  - one clock-in per employee per day: a second attempt is a 409.
   */
  async clockIn(dto: ClockInDto): Promise<AttendanceRecord> {
    const clockInAt = this.clock.now();
    clockInAt.setMilliseconds(0); // DATETIME has second precision
    const attendanceDate = toJakartaDate(clockInAt);

    const existing = await this.attendances.findOneBy({
      employeeId: dto.employeeId,
      attendanceDate,
    });
    if (existing) throw new ConflictException(alreadyClockedInMessage(existing.clockInAt));

    try {
      const saved = await this.attendances.save(
        this.attendances.create({
          employeeId: dto.employeeId,
          attendanceDate,
          clockInAt,
          photoPath: dto.photoPath,
          notes: dto.notes ?? null,
        }),
      );
      return toAttendanceRecord(saved);
    } catch (error) {
      // Two simultaneous requests can both pass the check above; the unique index stops the second.
      if (isDuplicateKey(error)) throw new ConflictException(alreadyClockedInMessage(null));
      throw error;
    }
  }

  async findToday(employeeId: string): Promise<TodayAttendance> {
    const now = this.clock.now();
    const date = toJakartaDate(now);
    const attendance = await this.attendances.findOneBy({ employeeId, attendanceDate: date });
    return {
      date,
      serverTime: now.toISOString(),
      attendance: attendance ? toAttendanceRecord(attendance) : null,
    };
  }

  async findAll(query: ListAttendanceDto): Promise<Paginated<AttendanceRecord>> {
    if (query.from && query.to && query.from > query.to) {
      throw new BadRequestException('from must be on or before to');
    }
    const page = query.page ?? 1;
    const limit = query.limit ?? DEFAULT_PAGE_SIZE;

    const qb = this.attendances.createQueryBuilder('attendance');
    if (query.employeeIds) {
      if (query.employeeIds.length === 0) {
        return { items: [], meta: buildPageMeta(page, limit, 0) };
      }
      qb.andWhere('attendance.employeeId IN (:...employeeIds)', {
        employeeIds: query.employeeIds,
      });
    }
    if (query.from) qb.andWhere('attendance.attendanceDate >= :from', { from: query.from });
    if (query.to) qb.andWhere('attendance.attendanceDate <= :to', { to: query.to });

    const [rows, total] = await qb
      .orderBy('attendance.attendanceDate', 'DESC')
      .addOrderBy('attendance.clockInAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { items: rows.map(toAttendanceRecord), meta: buildPageMeta(page, limit, total) };
  }

  async findOne(id: string): Promise<AttendanceRecord> {
    const attendance = await this.attendances.findOneBy({ id });
    if (!attendance) throw new NotFoundException(ATTENDANCE_NOT_FOUND);
    return toAttendanceRecord(attendance);
  }
}
