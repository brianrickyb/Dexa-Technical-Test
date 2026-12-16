import { cx } from '../../lib/cx.ts';
import type { PageMeta } from '../../lib/types.ts';
import { pageWindow } from './pagination.ts';
import { ChevronLeftIcon, ChevronRightIcon } from './icons.tsx';

const pageButton =
  'grid h-8 min-w-8 place-items-center rounded-md px-2 text-[13px] tabular transition-colors duration-[var(--dur-fast)] ' +
  'disabled:cursor-not-allowed disabled:text-muted/60 disabled:hover:bg-transparent';

export function Pagination({
  meta,
  onPageChange,
  disabled,
  className,
}: {
  meta: PageMeta;
  onPageChange: (page: number) => void;
  disabled?: boolean;
  className?: string;
}) {
  const { page, limit, totalItems, totalPages } = meta;
  if (totalItems === 0) return null;
  const first = (page - 1) * limit + 1;
  const last = Math.min(page * limit, totalItems);

  return (
    <nav
      aria-label="Pagination"
      className={cx(
        'flex flex-col items-center justify-between gap-3 border-t border-rule px-4 py-3 sm:flex-row',
        className,
      )}
    >
      <p className="text-[13px] text-muted tabular">
        {first}–{last} of {totalItems}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className={cx(pageButton, 'text-ink-2 hover:bg-paper-2 active:bg-paper-3')}
          disabled={disabled || page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeftIcon />
        </button>
        {pageWindow(page, totalPages).map((p, index) =>
          p === null ? (
            <span key={`gap-${index}`} className="px-1 text-[13px] text-muted" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              disabled={disabled}
              onClick={() => onPageChange(p)}
              aria-current={p === page ? 'page' : undefined}
              aria-label={`Page ${p}`}
              className={cx(
                pageButton,
                p === page
                  ? 'border border-accent/40 bg-accent-soft font-medium text-accent-press'
                  : 'text-ink-2 hover:bg-paper-2 active:bg-paper-3',
              )}
            >
              {p}
            </button>
          ),
        )}
        <button
          type="button"
          className={cx(pageButton, 'text-ink-2 hover:bg-paper-2 active:bg-paper-3')}
          disabled={disabled || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRightIcon />
        </button>
      </div>
    </nav>
  );
}
