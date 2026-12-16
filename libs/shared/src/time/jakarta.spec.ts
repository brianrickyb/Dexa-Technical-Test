import { addDays, formatJakartaTime, isIsoDate, isoWeekday, toJakartaDate } from './jakarta.js';

describe('Jakarta time helpers', () => {
  it('uses the Jakarta calendar day, not the UTC one', () => {
    // 18:30 UTC on the 16th is 01:30 WIB on the 17th.
    expect(toJakartaDate(new Date('2026-12-16T18:30:00Z'))).toBe('2026-12-17');
    // 16:59 UTC is still 23:59 WIB on the same day.
    expect(toJakartaDate(new Date('2026-12-16T16:59:59Z'))).toBe('2026-12-16');
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('returns ISO weekdays', () => {
    expect(isoWeekday('2026-12-14')).toBe(1); // Monday
    expect(isoWeekday('2026-12-20')).toBe(7); // Sunday
  });

  it('formats Jakarta wall-clock time', () => {
    expect(formatJakartaTime(new Date('2026-12-16T01:05:00Z'))).toBe('08:05');
  });

  it('validates real calendar dates only', () => {
    expect(isIsoDate('2026-12-16')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('16-12-2026')).toBe(false);
  });
});
