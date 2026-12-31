import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatBackupStamp,
  formatTimeHHMM,
  getCustomRange,
  getMonthRange,
  getRangeForFilter,
  getTodayRange,
  getWeekRange,
  isDayKeyInRange,
  isValidDayKey,
  parseDayKey,
  toDayKey,
} from '../src/core/dates';

function localDate(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  ms = 0,
): Date {
  return new Date(year, month - 1, day, hour, minute, second, ms);
}

describe('local day keys and midnight boundaries', () => {
  it('uses local time at 00:00:00 and 23:59:59 without UTC drift', () => {
    const startOfDay = localDate(2026, 12, 31, 0, 0, 0, 0);
    const endOfDay = localDate(2026, 12, 31, 23, 59, 59, 999);
    const nextMidnight = localDate(2027, 1, 1, 0, 0, 0, 0);

    expect(toDayKey(startOfDay)).toBe('2026-12-31');
    expect(toDayKey(endOfDay)).toBe('2026-12-31');
    expect(toDayKey(nextMidnight)).toBe('2027-01-01');

    expect(getTodayRange(endOfDay)).toEqual({
      startKey: '2026-12-31',
      endKey: '2026-12-31',
    });
    expect(formatTimeHHMM(startOfDay)).toBe('00:00');
    expect(formatTimeHHMM(endOfDay)).toBe('23:59');
    expect(formatBackupStamp(localDate(2026, 12, 31, 19, 30))).toBe('2026-12-31-1930');
  });

  it('validates real calendar dates and rejects fake ones', () => {
    expect(isValidDayKey('2024-02-29')).toBe(true);
    expect(isValidDayKey('2026-02-29')).toBe(false);
    expect(isValidDayKey('2026-04-31')).toBe(false);
    expect(isValidDayKey('2026-13-01')).toBe(false);
    expect(isValidDayKey('2026-00-10')).toBe(false);
    expect(isValidDayKey('2026-1-5')).toBe(false);
    expect(parseDayKey('bad')).toBeNull();
  });

  it('adds and subtracts days across month, leap day, and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(() => addDays('2026-02-29', 1)).toThrow(RangeError);
  });
});

describe('week (Monday start), month, and custom ranges', () => {
  it('starts the week on Monday and ends on Sunday across year end', () => {
    // 2026-12-28 is Monday, 2026-12-31 is Thursday, 2027-01-03 is Sunday
    expect(getWeekRange(localDate(2026, 12, 28, 0, 0))).toEqual({
      startKey: '2026-12-28',
      endKey: '2027-01-03',
    });
    expect(getWeekRange(localDate(2026, 12, 31, 23, 59))).toEqual({
      startKey: '2026-12-28',
      endKey: '2027-01-03',
    });
    expect(getWeekRange(localDate(2027, 1, 3, 23, 59))).toEqual({
      startKey: '2026-12-28',
      endKey: '2027-01-03',
    });
    // Next day (Monday 2027-01-04) starts a new week
    expect(getWeekRange(localDate(2027, 1, 4, 0, 0))).toEqual({
      startKey: '2027-01-04',
      endKey: '2027-01-10',
    });
  });

  it('handles leap day inside a week range', () => {
    // 2024-02-29 is Thursday
    expect(getWeekRange(localDate(2024, 2, 29, 10, 0))).toEqual({
      startKey: '2024-02-26',
      endKey: '2024-03-03',
    });
  });

  it('computes month ends accurately for 28, 29, 30, and 31 day months', () => {
    expect(getMonthRange(localDate(2024, 2, 15))).toEqual({
      startKey: '2024-02-01',
      endKey: '2024-02-29',
    });
    expect(getMonthRange(localDate(2026, 2, 28, 23, 59))).toEqual({
      startKey: '2026-02-01',
      endKey: '2026-02-28',
    });
    expect(getMonthRange(localDate(2026, 4, 1, 0, 0))).toEqual({
      startKey: '2026-04-01',
      endKey: '2026-04-30',
    });
    expect(getMonthRange(localDate(2026, 12, 31, 23, 59))).toEqual({
      startKey: '2026-12-01',
      endKey: '2026-12-31',
    });
  });

  it('validates custom ranges and checks inclusive membership', () => {
    const custom = getCustomRange('2026-12-01', '2026-12-31');
    expect(custom).toEqual({ startKey: '2026-12-01', endKey: '2026-12-31' });
    expect(getCustomRange('2026-12-31', '2026-12-01')).toBeNull();
    expect(getCustomRange('2026-02-29', '2026-03-01')).toBeNull();
    expect(getRangeForFilter('custom', localDate(2026, 12, 31))).toBeNull();
    expect(getRangeForFilter('custom', localDate(2026, 12, 31), custom!)).toEqual(custom);
    expect(getRangeForFilter('today', localDate(2026, 12, 31))).toEqual({
      startKey: '2026-12-31',
      endKey: '2026-12-31',
    });

    expect(isDayKeyInRange('2026-12-01', custom!)).toBe(true);
    expect(isDayKeyInRange('2026-12-15', custom!)).toBe(true);
    expect(isDayKeyInRange('2026-12-31', custom!)).toBe(true);
    expect(isDayKeyInRange('2026-11-30', custom!)).toBe(false);
    expect(isDayKeyInRange('2027-01-01', custom!)).toBe(false);
    expect(isDayKeyInRange('2026-02-29', custom!)).toBe(false);
  });
});
