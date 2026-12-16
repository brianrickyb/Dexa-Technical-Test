import {
  alreadyClockedInMessage,
  ATTENDANCE_PATTERNS,
  ATTENDANCE_SERVICE,
  type AttendanceRecord,
  type AuthUser,
  EMPLOYEE_PATTERNS,
  EMPLOYEE_SERVICE,
  type EmployeeRecord,
  type Paginated,
  Role,
  type TodayAttendance,
} from '@dexa/shared';
import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { RpcClient } from '../common/rpc/rpc-client.service.js';
import type { AttendanceQueryDto, DateRangeQueryDto } from './dto/attendance-request.dto.js';
import type {
  AttendanceDto,
  AttendanceEmployeeDto,
  TodayAttendanceDto,
} from './dto/attendance-response.dto.js';
import { PhotoStorage } from './photo-storage.service.js';
import { mimeTypeForPath, validatePhoto } from './photo-validation.js';

export function toAttendanceDto(
  record: AttendanceRecord,
  employee?: AttendanceEmployeeDto | null,
): AttendanceDto {
  return {
    id: record.id,
    employeeId: record.employeeId,
    attendanceDate: record.attendanceDate,
    clockInAt: record.clockInAt,
    notes: record.notes,
    photoUrl: `/api/attendance/${record.id}/photo`,
    ...(employee === undefined ? {} : { employee }),
  };
}

@Injectable()
export class AttendanceService {
  constructor(
    private readonly rpc: RpcClient,
    private readonly photos: PhotoStorage,
    @Inject(ATTENDANCE_SERVICE) private readonly attendanceClient: ClientProxy,
    @Inject(EMPLOYEE_SERVICE) private readonly employeeClient: ClientProxy,
  ) {}

  /**
   * Upload flow: validate the photo, refuse early if today is already recorded, store
   * the file, then ask attendance-service to record the clock-in (it stamps the time).
   * If that fails, the stored file is deleted again so no orphan photos pile up.
   */
  async clockIn(
    user: AuthUser,
    file: Express.Multer.File | undefined,
    notes?: string,
  ): Promise<AttendanceDto> {
    const photo = validatePhoto(file);

    const today = await this.attendance<TodayAttendance>(ATTENDANCE_PATTERNS.FIND_TODAY, {
      employeeId: user.employeeId,
    });
    if (today.attendance) {
      throw new ConflictException(alreadyClockedInMessage(today.attendance.clockInAt));
    }

    const photoPath = await this.photos.save(file!.buffer, photo.extension);
    try {
      const record = await this.attendance<AttendanceRecord>(ATTENDANCE_PATTERNS.CLOCK_IN, {
        employeeId: user.employeeId,
        photoPath,
        notes: notes ?? null,
      });
      return toAttendanceDto(record);
    } catch (error) {
      await this.photos.remove(photoPath);
      throw error;
    }
  }

  async today(user: AuthUser): Promise<TodayAttendanceDto> {
    const today = await this.attendance<TodayAttendance>(ATTENDANCE_PATTERNS.FIND_TODAY, {
      employeeId: user.employeeId,
    });
    return {
      date: today.date,
      serverTime: today.serverTime,
      attended: today.attendance !== null,
      attendance: today.attendance && toAttendanceDto(today.attendance),
    };
  }

  /** The caller's own history: the employee filter comes from the token, not the query. */
  async myHistory(user: AuthUser, query: DateRangeQueryDto): Promise<Paginated<AttendanceDto>> {
    const page = await this.attendance<Paginated<AttendanceRecord>>(ATTENDANCE_PATTERNS.FIND_ALL, {
      employeeIds: [user.employeeId],
      from: query.from,
      to: query.to,
      page: query.page,
      limit: query.limit,
    });
    return { items: page.items.map((record) => toAttendanceDto(record)), meta: page.meta };
  }

  /** HR monitoring: everyone's attendance, with employee names from employee-service. */
  async findAll(query: AttendanceQueryDto): Promise<Paginated<AttendanceDto>> {
    const page = await this.attendance<Paginated<AttendanceRecord>>(ATTENDANCE_PATTERNS.FIND_ALL, {
      employeeIds: query.employeeId ? [query.employeeId] : undefined,
      from: query.from,
      to: query.to,
      page: query.page,
      limit: query.limit,
    });

    const ids = [...new Set(page.items.map((record) => record.employeeId))];
    const employees = ids.length
      ? await this.rpc.send<EmployeeRecord[]>(this.employeeClient, EMPLOYEE_PATTERNS.FIND_BY_IDS, {
          ids,
        })
      : [];
    const byId = new Map(employees.map((employee) => [employee.id, employee]));

    return {
      items: page.items.map((record) => {
        const employee = byId.get(record.employeeId);
        return toAttendanceDto(
          record,
          employee
            ? {
                id: employee.id,
                employeeCode: employee.employeeCode,
                fullName: employee.fullName,
                department: employee.department,
                deleted: employee.deletedAt !== null,
              }
            : null,
        );
      }),
      meta: page.meta,
    };
  }

  /** Streams a proof photo to its owner or to HR. Anyone else gets a 404, not a hint. */
  async photo(user: AuthUser, attendanceId: string): Promise<StreamableFile> {
    const record = await this.attendance<AttendanceRecord>(ATTENDANCE_PATTERNS.FIND_ONE, {
      id: attendanceId,
    });
    if (user.role !== Role.HR_ADMIN && record.employeeId !== user.employeeId) {
      throw new NotFoundException('Attendance record not found');
    }
    const { stream, size } = await this.photos.open(record.photoPath);
    return new StreamableFile(stream, {
      type: mimeTypeForPath(record.photoPath),
      length: size,
      disposition: 'inline',
    });
  }

  private attendance<T>(pattern: string, payload: unknown): Promise<T> {
    return this.rpc.send<T>(this.attendanceClient, pattern, payload);
  }
}
