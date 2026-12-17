import type { ReactNode } from 'react';
import { cx } from '../../lib/cx.ts';
import type { PageMeta } from '../../lib/types.ts';
import { Pagination } from './Pagination.tsx';
import { EmptyState, ErrorState, Skeleton } from './StatePanels.tsx';

/*
 * Hallmark · component: data-table · genre: modern-minimal · theme: custom Dexa
 * states: loading (skeleton rows) · refetching (dimmed) · error (retry) · empty · populated
 * The table scrolls sideways inside its card on narrow screens; the page never does.
 */
export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: 'left' | 'right' | 'center';
  /** Extra classes for both th and td, e.g. a width or `hidden md:table-cell`. */
  className?: string;
}

export interface DataTableProps<T> {
  caption: string;
  columns: Column<T>[];
  rows: T[] | undefined;
  getRowId: (row: T) => string;
  isLoading?: boolean;
  /** True while new data loads behind existing rows (keeps the old page visible). */
  isFetching?: boolean;
  error?: string | null;
  onRetry?: () => void;
  empty?: ReactNode;
  pagination?: { meta: PageMeta; onPageChange: (page: number) => void };
  skeletonRows?: number;
}

const alignClass = { left: 'text-left', right: 'text-right', center: 'text-center' };

export function DataTable<T>({
  caption,
  columns,
  rows,
  getRowId,
  isLoading,
  isFetching,
  error,
  onRetry,
  empty,
  pagination,
  skeletonRows = 5,
}: DataTableProps<T>) {
  if (error && !rows) return <ErrorState message={error} onRetry={onRetry} />;

  const showSkeleton = isLoading && !rows;
  const isEmpty = !showSkeleton && rows?.length === 0;

  return (
    <div>
      {/* relative: keeps absolutely positioned bits (sr-only labels) inside the scroll box */}
      <div className="relative overflow-x-auto">
        <table
          className={cx(
            'w-full border-collapse text-sm transition-opacity duration-[var(--dur-base)]',
            isFetching && !showSkeleton && 'opacity-60',
          )}
          aria-busy={isLoading || isFetching || undefined}
        >
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-rule bg-paper">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cx(
                    'label-mono h-10 px-3 sm:px-4 font-medium whitespace-nowrap text-muted',
                    alignClass[column.align ?? 'left'],
                    column.className,
                  )}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {showSkeleton &&
              Array.from({ length: skeletonRows }, (_, rowIndex) => (
                <tr key={rowIndex} className="border-b border-rule last:border-0">
                  {columns.map((column) => (
                    <td key={column.key} className={cx('h-14 px-3 sm:px-4', column.className)}>
                      <Skeleton className="h-3.5 w-3/4 max-w-40" />
                    </td>
                  ))}
                </tr>
              ))}
            {rows?.map((row) => (
              <tr
                key={getRowId(row)}
                className="border-b border-rule transition-colors duration-[var(--dur-fast)] last:border-0 hover:bg-paper"
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cx(
                      'h-14 px-3 py-2 sm:px-4 align-middle text-ink-2',
                      alignClass[column.align ?? 'left'],
                      column.className,
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {isEmpty && (empty ?? <EmptyState title="Nothing here yet" />)}
      {error && rows && (
        <p
          role="alert"
          className="border-t border-rule bg-danger-soft px-4 py-2 text-[13px] text-danger"
        >
          {error}
        </p>
      )}
      {pagination && !showSkeleton && (
        <Pagination
          meta={pagination.meta}
          onPageChange={pagination.onPageChange}
          disabled={isFetching}
        />
      )}
    </div>
  );
}
