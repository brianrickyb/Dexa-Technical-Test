import { describe, expect, it } from 'vitest';
import { isValidRange } from './date-range.ts';
import { pageWindow } from './pagination.ts';
import { validatePhoto } from './photo.ts';

describe('pageWindow', () => {
  it('shows every page when there are few', () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(2, 3)).toEqual([1, 2, 3]);
  });

  it('collapses gaps around the current page', () => {
    expect(pageWindow(6, 11)).toEqual([1, null, 5, 6, 7, null, 11]);
    expect(pageWindow(1, 11)).toEqual([1, 2, null, 11]);
    expect(pageWindow(3, 11)).toEqual([1, 2, 3, 4, null, 11]);
  });
});

describe('isValidRange', () => {
  it('accepts open-ended and ordered ranges, rejects reversed ones', () => {
    expect(isValidRange({ from: '', to: '' })).toBe(true);
    expect(isValidRange({ from: '2026-12-01', to: '' })).toBe(true);
    expect(isValidRange({ from: '2026-12-01', to: '2026-12-01' })).toBe(true);
    expect(isValidRange({ from: '2026-12-02', to: '2026-12-01' })).toBe(false);
  });
});

describe('validatePhoto', () => {
  const file = (size: number, type: string) => new File([new Uint8Array(size)], 'p', { type });

  it('accepts JPEG/PNG/WebP up to 2 MB', () => {
    expect(validatePhoto(file(1000, 'image/jpeg'))).toBeNull();
    expect(validatePhoto(file(2 * 1024 * 1024, 'image/webp'))).toBeNull();
  });

  it('rejects other types and oversized files', () => {
    expect(validatePhoto(file(1000, 'image/gif'))).toMatch(/JPEG, PNG or WebP/);
    expect(validatePhoto(file(2 * 1024 * 1024 + 1, 'image/png'))).toMatch(/limit is 2 MB/);
  });
});
