import type { ReactNode } from 'react';
import { cx } from '../../lib/cx.ts';

/** Shared control styling for Input, Select and Textarea. */
export function controlClasses(invalid: boolean, extra?: string): string {
  return cx(
    'w-full rounded-md border bg-surface text-sm text-ink placeholder:text-muted',
    'transition-[border-color,box-shadow] duration-[var(--dur-fast)] ease-out',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0',
    'disabled:cursor-not-allowed disabled:bg-paper-2 disabled:text-muted',
    // <select> always matches :read-only, so limit the read-only tint to text fields
    '[&:read-only:not(select)]:bg-paper-2',
    invalid
      ? 'border-danger focus-visible:border-danger focus-visible:ring-danger/25'
      : 'border-rule-strong/55 hover:border-rule-strong focus-visible:border-focus focus-visible:ring-focus/20',
    extra,
  );
}

export function describedBy(id: string, error?: string, hint?: ReactNode): string | undefined {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}
