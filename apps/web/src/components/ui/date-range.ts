export interface DateRange {
  /** YYYY-MM-DD or '' for open-ended. */
  from: string;
  to: string;
}

export function isValidRange(range: DateRange): boolean {
  return !range.from || !range.to || range.from <= range.to;
}
