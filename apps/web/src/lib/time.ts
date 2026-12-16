/** All business dates are Jakarta dates (WIB, UTC+7), matching the attendance service. */
export const APP_TIME_ZONE = 'Asia/Jakarta';

const isoDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** YYYY-MM-DD of the given instant in Jakarta time. */
export function toJakartaIsoDate(date: Date = new Date()): string {
  return isoDateFormatter.format(date);
}

/** Adds whole days to a YYYY-MM-DD string (calendar arithmetic, no time zone involved). */
export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** First day of the month of a YYYY-MM-DD string. */
export function startOfMonthIso(isoDate: string): string {
  return `${isoDate.slice(0, 8)}01`;
}

export function formatJakartaTime(value: string | Date, withSeconds = false): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: withSeconds ? '2-digit' : undefined,
    hour12: false,
  }).format(typeof value === 'string' ? new Date(value) : value);
}

/** Formats a YYYY-MM-DD string, e.g. "Wed, 16 Dec 2026". */
export function formatIsoDate(isoDate: string, style: 'short' | 'long' = 'short'): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: style === 'long' ? 'long' : 'short',
    day: 'numeric',
    month: style === 'long' ? 'long' : 'short',
    year: 'numeric',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatJakartaDateTime(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value));
}

/** Hour of day (0–23) in Jakarta. */
export function jakartaHour(date: Date = new Date()): number {
  return (
    Number(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: APP_TIME_ZONE,
        hour: '2-digit',
        hour12: false,
      }).format(date),
    ) % 24
  );
}

export function greetingFor(date: Date = new Date()): string {
  const hour = jakartaHour(date);
  if (hour < 4) return 'Good evening';
  if (hour < 11) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}
