import { useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader.tsx';
import {
  Button,
  Card,
  DataTable,
  DateRangeFilter,
  EmptyState,
  isValidRange,
  type Column,
  type DateRange,
} from '../../components/ui/index.ts';
import { useMyAttendance } from '../../features/attendance/api.ts';
import { AttendancePhoto } from '../../features/attendance/AttendancePhoto.tsx';
import { PhotoPreviewModal } from '../../features/attendance/PhotoPreviewModal.tsx';
import { useRangeParams } from '../../features/attendance/use-range-params.ts';
import { getErrorMessage } from '../../lib/api.ts';
import { addDaysIso, formatIsoDate, formatJakartaTime, toJakartaIsoDate } from '../../lib/time.ts';
import type { AttendanceRecord } from '../../lib/types.ts';

const PAGE_SIZE = 10;

function defaultRange(): DateRange {
  const today = toJakartaIsoDate();
  return { from: addDaysIso(today, -29), to: today };
}

export function HistoryPage() {
  const { range, page, update } = useRangeParams(defaultRange);
  const [draft, setDraft] = useState<DateRange | null>(null);
  const [preview, setPreview] = useState<AttendanceRecord | null>(null);

  // While the user has an invalid range typed in, keep it local and don't query.
  const shown = draft ?? range;
  const valid = isValidRange(shown);
  const history = useMyAttendance(
    { from: range.from || undefined, to: range.to || undefined, page, limit: PAGE_SIZE },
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

  const columns: Column<AttendanceRecord>[] = [
    {
      key: 'date',
      header: 'Date',
      cell: (r) => (
        <span className="font-medium text-ink sm:whitespace-nowrap">
          {formatIsoDate(r.attendanceDate)}
        </span>
      ),
    },
    {
      key: 'time',
      header: 'Clock-in',
      cell: (r) => (
        <span className="font-mono text-[13px] whitespace-nowrap text-ink tabular">
          {formatJakartaTime(r.clockInAt)} WIB
        </span>
      ),
    },
    {
      key: 'notes',
      header: 'Notes',
      className: 'hidden md:table-cell',
      cell: (r) =>
        r.notes ? (
          <span className="line-clamp-2 max-w-md text-ink-2">{r.notes}</span>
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
          aria-label={`View photo from ${formatIsoDate(r.attendanceDate)}`}
          className="ml-auto block rounded-md transition-opacity duration-[var(--dur-fast)] hover:opacity-85"
        >
          <AttendancePhoto photoUrl={r.photoUrl} alt="" className="h-10 w-14 border border-rule" />
        </button>
      ),
    },
  ];

  const filtered = Boolean(range.from || range.to);

  return (
    <>
      <PageHeader title="History" description="Your clock-ins, newest first." />
      <Card>
        <div className="border-b border-rule px-4 py-4 sm:px-5">
          <DateRangeFilter value={shown} onChange={onRangeChange} />
        </div>
        {valid ? (
          <DataTable
            caption="Your clock-in history"
            columns={columns}
            rows={history.data?.items}
            getRowId={(r) => r.id}
            isLoading={history.isPending}
            isFetching={history.isFetching && !history.isPending}
            error={history.isError ? getErrorMessage(history.error) : null}
            onRetry={() => void history.refetch()}
            empty={
              <EmptyState
                title={filtered ? 'No clock-ins in this period' : 'No clock-ins yet'}
                description={
                  filtered
                    ? 'Try a wider date range.'
                    : 'Your clock-ins will appear here once you start.'
                }
                action={
                  filtered && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onRangeChange({ from: '', to: '' })}
                    >
                      Show all time
                    </Button>
                  )
                }
              />
            }
            pagination={
              history.data && {
                meta: history.data.meta,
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
