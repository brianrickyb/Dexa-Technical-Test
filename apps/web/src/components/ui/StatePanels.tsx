import type { ReactNode } from 'react';
import { cx } from '../../lib/cx.ts';
import { Button } from './Button.tsx';
import { AlertIcon, InboxIcon, RefreshIcon, Spinner } from './icons.tsx';

/*
 * The three non-happy states every data view needs: empty, error, loading.
 */
export function EmptyState({
  title,
  description,
  action,
  icon = <InboxIcon size={20} />,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex flex-col items-center px-6 py-12 text-center', className)}>
      <span className="grid size-10 place-items-center rounded-md border border-rule bg-paper-2 text-muted">
        {icon}
      </span>
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Couldn't load this",
  message,
  onRetry,
  retrying,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cx('flex flex-col items-center px-6 py-12 text-center', className)}
    >
      <span className="grid size-10 place-items-center rounded-md border border-danger/25 bg-danger-soft text-danger">
        <AlertIcon size={20} />
      </span>
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{message}</p>
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          className="mt-5"
          icon={<RefreshIcon size={14} />}
          loading={retrying}
          onClick={onRetry}
        >
          Try again
        </Button>
      )}
    </div>
  );
}

export function LoadingState({
  label = 'Loading…',
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cx(
        'flex items-center justify-center gap-2.5 px-6 py-12 text-sm text-muted',
        className,
      )}
    >
      <Spinner />
      {label}
    </div>
  );
}

/** Grey placeholder block for skeleton layouts. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx('block animate-pulse-soft rounded-sm bg-paper-3', className)}
    />
  );
}

/** Bordered surface used for page sections and tables. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-lg border border-rule bg-surface', className)}>
      {children}
    </section>
  );
}
