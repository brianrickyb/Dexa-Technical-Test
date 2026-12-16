import { describe, expect, it } from 'vitest';
import {
  addDaysIso,
  formatJakartaTime,
  greetingFor,
  startOfMonthIso,
  toJakartaIsoDate,
} from './time.ts';

describe('time helpers', () => {
  it('uses the Jakarta calendar date, not UTC', () => {
    // 18:30 UTC on 16 Dec is 01:30 WIB on 17 Dec.
    expect(toJakartaIsoDate(new Date('2026-12-16T18:30:00Z'))).toBe('2026-12-17');
    expect(toJakartaIsoDate(new Date('2026-12-16T16:59:59Z'))).toBe('2026-12-16');
  });

  it('adds days across month and year ends', () => {
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28');
    expect(startOfMonthIso('2026-12-16')).toBe('2026-12-01');
  });

  it('formats times in WIB as 24-hour', () => {
    expect(formatJakartaTime('2026-12-16T01:05:09Z')).toBe('08:05');
    expect(formatJakartaTime('2026-12-16T01:05:09Z', true)).toBe('08:05:09');
  });
});

describe('greetingFor', () => {
  it('follows the Jakarta clock', () => {
    // WIB = UTC+7
    expect(greetingFor(new Date('2026-12-16T01:00:00Z'))).toBe('Good morning'); // 08:00
    expect(greetingFor(new Date('2026-12-16T08:51:00Z'))).toBe('Good afternoon'); // 15:51
    expect(greetingFor(new Date('2026-12-16T12:00:00Z'))).toBe('Good evening'); // 19:00
  });
});
