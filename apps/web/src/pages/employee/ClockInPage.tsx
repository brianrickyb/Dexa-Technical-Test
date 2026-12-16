import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { PageHeader } from '../../components/layout/PageHeader.tsx';
import {
  AlertIcon,
  Badge,
  Button,
  Card,
  CheckIcon,
  ErrorState,
  PhotoCapture,
  Skeleton,
  Textarea,
  useToast,
} from '../../components/ui/index.ts';
import { useClockIn, useTodayAttendance } from '../../features/attendance/api.ts';
import {
  clockInSchema,
  NOTES_MAX_LENGTH,
  type ClockInFormValues,
} from '../../features/attendance/clock-in-schema.ts';
import { LiveTime } from '../../features/attendance/LiveTime.tsx';
import { getErrorMessage, getErrorStatus } from '../../lib/api.ts';
import { formatIsoDate, formatJakartaTime } from '../../lib/time.ts';

export function ClockInPage() {
  const today = useTodayAttendance();

  return (
    <>
      <PageHeader
        title="Clock in"
        description={
          today.data
            ? formatIsoDate(today.data.date, 'long')
            : "Record today's attendance with a photo."
        }
      />
      {today.isPending ? (
        <Card className="p-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="mt-4 aspect-[4/3] w-full max-w-lg" />
        </Card>
      ) : today.isError ? (
        <Card>
          <ErrorState
            message={getErrorMessage(today.error)}
            onRetry={() => void today.refetch()}
            retrying={today.isFetching}
          />
        </Card>
      ) : today.data.attended && today.data.attendance ? (
        <AlreadyClockedIn clockInAt={today.data.attendance.clockInAt} />
      ) : (
        <ClockInForm />
      )}
    </>
  );
}

function AlreadyClockedIn({ clockInAt }: { clockInAt: string }) {
  return (
    <Card className="flex flex-col items-start gap-4 p-5 sm:p-6">
      <Badge tone="success">
        <CheckIcon size={12} />
        Clocked in
      </Badge>
      <p className="font-display text-2xl font-semibold text-ink">
        You clocked in today at {formatJakartaTime(clockInAt)} WIB.
      </p>
      <p className="text-sm text-muted">One clock-in per day. See you tomorrow.</p>
      <Link
        to="/dashboard"
        className="inline-flex h-10 items-center rounded-md border border-rule-strong/60 bg-surface px-4 text-sm font-medium text-ink hover:bg-paper-2 active:bg-paper-3"
      >
        Back to today
      </Link>
    </Card>
  );
}

function ClockInForm() {
  const clockIn = useClockIn();
  const navigate = useNavigate();
  const toast = useToast();
  const [progress, setProgress] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ClockInFormValues>({
    resolver: zodResolver(clockInSchema),
    defaultValues: { photo: null, notes: '' },
  });
  const notesLength = useWatch({ control, name: 'notes' }).length;

  const onSubmit = handleSubmit(async ({ photo, notes }) => {
    if (!photo) return;
    setFormError(null);
    setProgress(0);
    try {
      const record = await clockIn.mutateAsync({ photo, notes, onProgress: setProgress });
      toast.success(`Clocked in at ${formatJakartaTime(record.clockInAt)} WIB.`);
      navigate('/dashboard');
    } catch (error) {
      const status = getErrorStatus(error);
      const message = getErrorMessage(error);
      if (status === 413 || status === 415) {
        setError('photo', { message });
      } else if (status === 409) {
        // Clocked in from another tab or device; the refreshed status replaces this form.
        toast.info(message);
      } else {
        setFormError(message);
      }
    } finally {
      setProgress(null);
    }
  });

  const busy = isSubmitting || clockIn.isPending;
  const loadingText =
    progress !== null && progress < 100 ? `Uploading ${progress}%` : 'Recording clock-in…';

  return (
    <Card className="max-w-4xl">
      <form
        onSubmit={onSubmit}
        noValidate
        className="grid gap-6 p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_17rem]"
      >
        <Controller
          control={control}
          name="photo"
          render={({ field, fieldState }) => (
            <PhotoCapture
              value={field.value}
              onChange={(file) => field.onChange(file)}
              error={fieldState.error?.message}
              disabled={busy}
            />
          )}
        />

        <div className="flex flex-col gap-5">
          <div className="rounded-md border border-rule bg-paper px-4 py-3">
            <p className="label-mono text-muted">Jakarta time now</p>
            <LiveTime className="mt-1 block font-mono text-2xl font-medium text-ink tabular" />
            <p className="mt-1 text-[13px] text-muted">
              The server stamps the exact time when you submit.
            </p>
          </div>

          <Textarea
            label="Notes"
            rows={4}
            placeholder="What are you working on today?"
            hint={`Optional · ${notesLength}/${NOTES_MAX_LENGTH}`}
            error={errors.notes?.message}
            disabled={busy}
            {...register('notes')}
          />

          {formError && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-md border border-danger/25 bg-danger-soft px-3 py-2.5 text-sm text-danger"
            >
              <AlertIcon className="mt-0.5 shrink-0" />
              {formError}
            </p>
          )}

          <Button type="submit" size="lg" fullWidth loading={busy} loadingText={loadingText}>
            Clock in
          </Button>
        </div>
      </form>
    </Card>
  );
}
