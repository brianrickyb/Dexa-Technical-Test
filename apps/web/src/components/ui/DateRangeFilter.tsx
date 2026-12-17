import { useId } from 'react';
import { cx } from '../../lib/cx.ts';
import { addDaysIso, startOfMonthIso, toJakartaIsoDate } from '../../lib/time.ts';
import { isValidRange, type DateRange } from './date-range.ts';
import { controlClasses } from './field-styles.ts';
import { AlertIcon } from './icons.tsx';

/*
 * Hallmark · component: date-range-filter · genre: modern-minimal · theme: custom Dexa
 * Two native date inputs (YYYY-MM-DD, Jakarta calendar) plus quick presets.
 * states: default · hover · focus · active preset · invalid range
 */
interface Preset {
  label: string;
  range: (today: string) => DateRange;
}

const PRESETS: Preset[] = [
  { label: 'Today', range: (today) => ({ from: today, to: today }) },
  { label: '7 days', range: (today) => ({ from: addDaysIso(today, -6), to: today }) },
  { label: '30 days', range: (today) => ({ from: addDaysIso(today, -29), to: today }) },
  { label: 'This month', range: (today) => ({ from: startOfMonthIso(today), to: today }) },
  { label: 'All time', range: () => ({ from: '', to: '' }) },
];

export function DateRangeFilter({
  value,
  onChange,
  className,
}: {
  value: DateRange;
  /** Called on every edit; check isValidRange before querying with it. */
  onChange: (range: DateRange) => void;
  className?: string;
}) {
  const id = useId();
  const today = toJakartaIsoDate();
  const invalid = !isValidRange(value);

  return (
    <fieldset className={cx('flex min-w-0 flex-col gap-2', className)}>
      <legend className="sr-only">Date range</legend>
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex min-w-0 flex-1 basis-32 flex-col gap-1.5 sm:flex-none sm:basis-auto">
          <label htmlFor={`${id}-from`} className="text-[13px] font-medium text-ink">
            From
          </label>
          <input
            id={`${id}-from`}
            type="date"
            value={value.from}
            max={value.to || today}
            onChange={(event) => onChange({ ...value, from: event.target.value })}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? `${id}-error` : undefined}
            className={controlClasses(invalid, 'h-10 px-3 tabular sm:w-40')}
          />
        </div>
        <div className="flex min-w-0 flex-1 basis-32 flex-col gap-1.5 sm:flex-none sm:basis-auto">
          <label htmlFor={`${id}-to`} className="text-[13px] font-medium text-ink">
            To
          </label>
          <input
            id={`${id}-to`}
            type="date"
            value={value.to}
            min={value.from || undefined}
            max={today}
            onChange={(event) => onChange({ ...value, to: event.target.value })}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? `${id}-error` : undefined}
            className={controlClasses(invalid, 'h-10 px-3 tabular sm:w-40')}
          />
        </div>
        <div className="flex w-full flex-wrap items-center gap-0.5 rounded-md border border-rule bg-paper p-0.5 sm:h-10 sm:w-auto sm:flex-nowrap">
          {PRESETS.map((preset) => {
            const range = preset.range(today);
            const active = range.from === value.from && range.to === value.to;
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(range)}
                className={cx(
                  'h-8 flex-1 rounded-sm px-2 text-[13px] whitespace-nowrap sm:h-full sm:px-2.5 transition-colors duration-[var(--dur-fast)] sm:flex-none',
                  active
                    ? 'bg-surface font-medium text-ink shadow-[inset_0_0_0_1px_var(--color-rule-2)]'
                    : 'text-muted hover:bg-paper-2 hover:text-ink active:bg-paper-3',
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>
      {invalid && (
        <p
          id={`${id}-error`}
          role="alert"
          className="flex items-center gap-1.5 text-[13px] text-danger"
        >
          <AlertIcon size={14} />
          The start date must be on or before the end date.
        </p>
      )}
    </fieldset>
  );
}
