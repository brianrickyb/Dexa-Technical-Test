import { useSearchParams } from 'react-router';
import type { DateRange } from '../../components/ui/index.ts';
import { isIsoDateString } from '../../lib/search-params.ts';

/**
 * A date range and page number kept in the URL (?from&to&page plus any extra
 * keys), so reload, back/forward and shared links keep the filter.
 * No from/to in the URL means `defaultRange`; empty values mean open-ended.
 */
export function useRangeParams(defaultRange: () => DateRange) {
  const [params, setParams] = useSearchParams();
  const hasRange = params.has('from') || params.has('to');
  const range: DateRange = hasRange
    ? {
        from: isIsoDateString(params.get('from')) ? params.get('from')! : '',
        to: isIsoDateString(params.get('to')) ? params.get('to')! : '',
      }
    : defaultRange();
  const page = Math.max(1, Math.floor(Number(params.get('page'))) || 1);

  /** Changing a filter resets to page 1 and replaces history; paging pushes. */
  const update = (next: {
    range?: DateRange;
    page?: number;
    extra?: Record<string, string | undefined>;
  }) => {
    const search = new URLSearchParams(params);
    const nextRange = next.range ?? range;
    search.set('from', nextRange.from);
    search.set('to', nextRange.to);
    for (const [key, value] of Object.entries(next.extra ?? {})) {
      if (value) search.set(key, value);
      else search.delete(key);
    }
    const nextPage = next.page ?? 1;
    if (nextPage > 1) search.set('page', String(nextPage));
    else search.delete('page');
    setParams(search, { replace: next.page === undefined });
  };

  return { params, range, page, update };
}
