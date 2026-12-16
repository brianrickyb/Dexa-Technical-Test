import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '../../components/layout/PageHeader.tsx';
import {
  Badge,
  Card,
  CheckIcon,
  ClockIcon,
  EmptyState,
  ErrorState,
  Skeleton,
} from '../../components/ui/index.ts';
import { useMyAttendance, useTodayAttendance } from '../../features/attendance/api.ts';
import { AttendancePhoto } from '../../features/attendance/AttendancePhoto.tsx';
import { PhotoPreviewModal } from '../../features/attendance/PhotoPreviewModal.tsx';
import { useMe } from '../../features/auth/use-me.ts';
import { getErrorMessage } from '../../lib/api.ts';
import { formatIsoDate, formatJakartaTime, greetingFor } from '../../lib/time.ts';
import type { AttendanceRecord } from '../../lib/types.ts';

const linkButton =
  'inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium whitespace-nowrap transition-colors duration-[var(--dur-fast)] active:translate-y-px';

export function DashboardPage() {
  const me = useMe();
  const today = useTodayAttendance();
  const recent = useMyAttendance({ page: 1, limit: 5 });
  const [preview, setPreview] = useState<AttendanceRecord | null>(null);

  const firstName = me.data?.employee?.fullName.split(' ')[0];

  return (
    <>
      <PageHeader
        title={firstName ? `${greetingFor()}, ${firstName}` : 'Today'}
        description={
          today.data ? formatIsoDate(today.data.date, 'long') : 'Your attendance for today.'
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="overflow-hidden">
          <TodayStatus query={today} onPreview={(record) => setPreview(record)} />
        </Card>

        <Card>
          <div className="border-b border-rule px-5 py-4">
            <h2 className="text-base font-semibold">Your details</h2>
          </div>
          {me.isPending ? (
            <div className="flex flex-col gap-3 px-5 py-4">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-3/5" />
            </div>
          ) : me.isError || !me.data.employee ? (
            <p className="px-5 py-4 text-sm text-muted">
              {me.isError
                ? getErrorMessage(me.error)
                : 'No employee profile is linked to this account.'}
            </p>
          ) : (
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-3 px-5 py-4 text-sm">
              <dt className="text-muted">Employee code</dt>
              <dd className="font-mono text-[13px] text-ink">{me.data.employee.employeeCode}</dd>
              <dt className="text-muted">Department</dt>
              <dd className="text-ink">{me.data.employee.department}</dd>
              <dt className="text-muted">Position</dt>
              <dd className="text-ink">{me.data.employee.position}</dd>
              <dt className="text-muted">Email</dt>
              <dd className="truncate text-ink">{me.data.email}</dd>
            </dl>
          )}
        </Card>
      </div>

      <Card className="mt-5">
        <div className="flex items-center justify-between gap-4 border-b border-rule px-5 py-4">
          <h2 className="text-base font-semibold">Recent clock-ins</h2>
          <Link to="/history" className="text-sm font-medium text-accent hover:underline">
            View history
          </Link>
        </div>
        {recent.isPending ? (
          <ul className="divide-y divide-rule">
            {Array.from({ length: 3 }, (_, index) => (
              <li key={index} className="flex items-center gap-4 px-5 py-3">
                <Skeleton className="size-10 rounded-md" />
                <Skeleton className="h-4 w-40" />
              </li>
            ))}
          </ul>
        ) : recent.isError ? (
          <ErrorState
            message={getErrorMessage(recent.error)}
            onRetry={() => void recent.refetch()}
            retrying={recent.isFetching}
          />
        ) : recent.data.items.length === 0 ? (
          <EmptyState title="No clock-ins yet" description="Your clock-ins will show up here." />
        ) : (
          <ul className="divide-y divide-rule">
            {recent.data.items.map((record) => (
              <li key={record.id}>
                <button
                  type="button"
                  onClick={() => setPreview(record)}
                  className="flex w-full items-center gap-4 px-5 py-3 text-left transition-colors duration-[var(--dur-fast)] hover:bg-paper active:bg-paper-2"
                >
                  <AttendancePhoto photoUrl={record.photoUrl} alt="" className="size-10 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">
                      {formatIsoDate(record.attendanceDate)}
                    </span>
                    <span className="block truncate text-[13px] text-muted">
                      {record.notes ?? 'No notes'}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[13px] text-ink tabular">
                    {formatJakartaTime(record.clockInAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <PhotoPreviewModal record={preview} onClose={() => setPreview(null)} />
    </>
  );
}

function TodayStatus({
  query,
  onPreview,
}: {
  query: ReturnType<typeof useTodayAttendance>;
  onPreview: (record: AttendanceRecord) => void;
}) {
  if (query.isPending) {
    return (
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-12 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <ErrorState
        title="Couldn't load today's status"
        message={getErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }

  const record = query.data.attendance;
  if (!query.data.attended || !record) {
    return (
      <div className="flex flex-col items-start gap-5 p-5 sm:p-6">
        <Badge tone="warning" dot>
          Not clocked in
        </Badge>
        <div>
          <p className="font-display text-2xl font-semibold text-ink">
            You haven't clocked in today.
          </p>
          <p className="mt-1.5 text-sm text-muted">
            Take a photo at your workspace. The server records the time when you submit.
          </p>
        </div>
        <Link
          to="/clock-in"
          className={`${linkButton} bg-accent text-accent-ink hover:bg-accent-hover`}
        >
          <ClockIcon />
          Clock in now
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:p-6">
      <div className="min-w-0 flex-1">
        <Badge tone="success">
          <CheckIcon size={12} />
          Clocked in
        </Badge>
        <p className="mt-4 font-mono text-5xl font-medium tracking-tight text-ink tabular">
          {formatJakartaTime(record.clockInAt)}
          <span className="ml-2 text-base text-muted">WIB</span>
        </p>
        <p className="mt-2 text-sm text-muted">Recorded by the server. You're done for today.</p>
        {record.notes && (
          <p className="mt-4 border-l-2 border-rule-2 pl-3 text-sm leading-relaxed text-ink-2">
            {record.notes}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onPreview(record)}
        aria-label="View today's proof photo"
        className="group relative shrink-0 self-start rounded-md"
      >
        <AttendancePhoto
          photoUrl={record.photoUrl}
          alt="Today's proof photo"
          className="h-36 w-48 border border-rule transition-opacity duration-[var(--dur-fast)] group-hover:opacity-90"
        />
      </button>
    </div>
  );
}
