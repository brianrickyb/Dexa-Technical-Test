import { useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader.tsx';
import {
  Badge,
  Button,
  Card,
  DataTable,
  DateRangeFilter,
  EmptyState,
  isValidRange,
  Select,
  type Column,
  type DateRange,
} from '../../components/ui/index.ts';
import { useAllAttendance } from '../../features/attendance/api.ts';
import { AttendancePhoto } from '../../features/attendance/AttendancePhoto.tsx';
import { PhotoPreviewModal } from '../../features/attendance/PhotoPreviewModal.tsx';
import { useRangeParams } from '../../features/attendance/use-range-params.ts';
import { useEmployeeOptions } from '../../features/employees/api.ts';
import { getErrorMessage } from '../../lib/api.ts';
import { addDaysIso, formatIsoDate, formatJakartaTime, toJakartaIsoDate } from '../../lib/time.ts';
import type { AttendanceRecord } from '../../lib/types.ts';

const PAGE_SIZE = 15;

function lastSevenDays(): DateRange {
  const today = toJakartaIsoDate();
  return { from: addDaysIso(today, -6), to: today };
}

/** Read-only monitoring of every employee's clock-ins (?employeeId&from&to&page). */
export function AttendancePage() {
  const { params, range, page, update } = useRangeParams(lastSevenDays);
  const employeeId = params.get('employeeId') ?? '';
  const [draft, setDraft] = useState<DateRange | null>(null);
  const [preview, setPreview] = useState<AttendanceRecord | null>(null);

  const employees = useEmployeeOptions();
  const shown = draft ?? range;
  const attendance = useAllAttendance(
    {
      employeeId: employeeId || undefined,
      from: range.from || undefined,
      to: range.to || undefined,
      page,
      limit: PAGE_SIZE,
    },
    isValidRange(range),
  );

  const onRangeChange = (next: DateRange) => {
    if (isValidRange(next)) {
      setDraft(null);
      update({ range: next });
    } else {
      setDraft(next);
    }
  };

  // Someone deleted since keeps their history but drops out of the picker; keep them selectable.
  const selectedMissing =
    employeeId && employees.data && !employees.data.some((e) => e.id === employeeId);

  const columns: Column<AttendanceRecord>[] = [
    {
      key: 'employee',
      header: 'Employee',
      cell: (r) =>
        r.employee ? (
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-medium text-ink">
              <span className="truncate">{r.employee.fullName}</span>
              {r.employee.deleted && <Badge>Deleted</Badge>}
            </p>
            <p className="font-mono text-xs text-muted">{r.employee.employeeCode}</p>
          </div>
        ) : (
          <span className="text-muted">Unknown employee</span>
        ),
    },
    {
      key: 'department',
      header: 'Department',
      className: 'hidden lg:table-cell',
      cell: (r) => r.employee?.department ?? '—',
    },
    {
      key: 'date',
      header: 'Date',
      cell: (r) => (
        <div className="sm:whitespace-nowrap">
          <p className="text-ink">{formatIsoDate(r.attendanceDate)}</p>
          <p className="font-mono text-xs whitespace-nowrap text-muted tabular md:hidden">
            {formatJakartaTime(r.clockInAt)} WIB
          </p>
        </div>
      ),
    },
    {
      key: 'time',
      header: 'Clock-in',
      className: 'hidden md:table-cell',
      cell: (r) => (
        <span className="font-mono text-[13px] whitespace-nowrap text-ink tabular">
          {formatJakartaTime(r.clockInAt)} WIB
        </span>
      ),
    },
    {
      key: 'notes',
      header: 'Notes',
      className: 'hidden xl:table-cell',
      cell: (r) =>
        r.notes ? (
          <span className="line-clamp-2 max-w-xs">{r.notes}</span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: 'photo',
      header: 'Photo',
      align: 'right',
      cell: (r) => (
        <button
          type="button"
          onClick={() => setPreview(r)}
          aria-label={`View photo from ${r.employee?.fullName ?? 'employee'} on ${formatIsoDate(r.attendanceDate)}`}
          className="ml-auto block rounded-md transition-opacity duration-[var(--dur-fast)] hover:opacity-85"
        >
          <AttendancePhoto photoUrl={r.photoUrl} alt="" className="h-10 w-14 border border-rule" />
        </button>
      ),
    },
  ];

  const total = attendance.data?.meta.totalItems;
  const filteredByPerson = Boolean(employeeId);

  return (
    <>
      <PageHeader
        title="Attendance"
        description={
          total === undefined
            ? 'Clock-ins across all employees. View only.'
            : `${total} ${total === 1 ? 'clock-in' : 'clock-ins'} in this view. View only.`
        }
      />
      <Card>
        <div className="flex flex-col gap-4 border-b border-rule px-4 py-4 sm:px-5 lg:flex-row lg:items-start">
          <Select
            label="Employee"
            placeholder={employees.isPending ? 'Loading employees…' : 'All employees'}
            value={employeeId}
            onChange={(event) => update({ extra: { employeeId: event.target.value } })}
            containerClassName="lg:w-64"
            options={[
              ...(employees.data ?? []).map((e) => ({
                value: e.id,
                label: `${e.fullName} · ${e.employeeCode}${e.isActive ? '' : ' (inactive)'}`,
              })),
              ...(selectedMissing
                ? [{ value: employeeId, label: 'Selected employee (removed)' }]
                : []),
            ]}
            hint={employees.isError ? "Couldn't load the employee list." : undefined}
          />
          <DateRangeFilter value={shown} onChange={onRangeChange} className="min-w-0 flex-1" />
        </div>

        {isValidRange(shown) ? (
          <DataTable
            caption="Attendance records"
            columns={columns}
            rows={attendance.data?.items}
            getRowId={(r) => r.id}
            isLoading={attendance.isPending}
            isFetching={attendance.isFetching && !attendance.isPending}
            error={attendance.isError ? getErrorMessage(attendance.error) : null}
            onRetry={() => void attendance.refetch()}
            skeletonRows={6}
            empty={
              <EmptyState
                title="No clock-ins match"
                description={
                  filteredByPerson
                    ? 'This employee has no clock-ins in this period.'
                    : 'Nobody clocked in during this period.'
                }
                action={
                  (filteredByPerson || range.from || range.to) && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        update({ range: { from: '', to: '' }, extra: { employeeId: '' } })
                      }
                    >
                      Show everything
                    </Button>
                  )
                }
              />
            }
            pagination={
              attendance.data && {
                meta: attendance.data.meta,
                onPageChange: (next) => update({ page: next }),
              }
            }
          />
        ) : (
          <EmptyState
            title="Fix the date range"
            description="Pick a start date on or before the end date."
          />
        )}
      </Card>
      <PhotoPreviewModal record={preview} onClose={() => setPreview(null)} />
    </>
  );
}
