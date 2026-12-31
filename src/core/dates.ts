export type DateFilter = 'today' | 'week' | 'month' | 'custom';

export interface DayRange {
  startKey: string; // inclusive YYYY-MM-DD in local time
  endKey: string; // inclusive YYYY-MM-DD in local time
}

const DAY_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function pad4(value: number): string {
  return String(value).padStart(4, '0');
}

function asDate(input: Date | number): Date {
  return input instanceof Date ? new Date(input.getTime()) : new Date(input);
}

export function toDayKey(input: Date | number): string {
  const date = asDate(input);
  return `${pad4(date.getFullYear())}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDayKey(dayKey: string): Date | null {
  const match = DAY_KEY_RE.exec(dayKey);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  // Use local noon for calendar math to avoid DST edge cases.
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

export function isValidDayKey(dayKey: string): boolean {
  return parseDayKey(dayKey) !== null;
}

export function addDays(dayKey: string, days: number): string {
  const date = parseDayKey(dayKey);
  if (!date) {
    throw new RangeError(`Invalid dayKey: ${dayKey}`);
  }
  date.setDate(date.getDate() + days);
  return toDayKey(date);
}

export function getTodayRange(now: Date | number): DayRange {
  const key = toDayKey(now);
  return { startKey: key, endKey: key };
}

export function getWeekRange(now: Date | number): DayRange {
  const date = asDate(now);
  const currentKey = toDayKey(date);
  // Week starts on Monday: Mon=0, Tue=1, ..., Sat=5, Sun=6
  const daysSinceMonday = (date.getDay() + 6) % 7;
  const startKey = addDays(currentKey, -daysSinceMonday);
  const endKey = addDays(startKey, 6);
  return { startKey, endKey };
}

export function getMonthRange(now: Date | number): DayRange {
  const date = asDate(now);
  const year = date.getFullYear();
  const monthIndex = date.getMonth();
  const lastDay = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0).getDate();

  return {
    startKey: `${pad4(year)}-${pad2(monthIndex + 1)}-01`,
    endKey: `${pad4(year)}-${pad2(monthIndex + 1)}-${pad2(lastDay)}`,
  };
}

export function getCustomRange(startKey: string, endKey: string): DayRange | null {
  if (!isValidDayKey(startKey) || !isValidDayKey(endKey) || startKey > endKey) {
    return null;
  }
  return { startKey, endKey };
}

export function getRangeForFilter(
  filter: DateFilter,
  now: Date | number,
  custom?: DayRange,
): DayRange | null {
  switch (filter) {
    case 'today':
      return getTodayRange(now);
    case 'week':
      return getWeekRange(now);
    case 'month':
      return getMonthRange(now);
    case 'custom':
      return custom ? getCustomRange(custom.startKey, custom.endKey) : null;
  }
}

export function isDayKeyInRange(dayKey: string, range: DayRange): boolean {
  return isValidDayKey(dayKey) && dayKey >= range.startKey && dayKey <= range.endKey;
}

export function formatTimeHHMM(input: Date | number): string {
  const date = asDate(input);
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatBackupStamp(input: Date | number): string {
  const date = asDate(input);
  return `${toDayKey(date)}-${pad2(date.getHours())}${pad2(date.getMinutes())}`;
}

export function toLocalDateTimeInputValue(input: Date | number): string {
  const date = asDate(input);
  return `${toDayKey(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

const LOCAL_DATE_TIME_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/;

export function fromLocalDateTimeInputValue(value: string): number | null {
  const match = LOCAL_DATE_TIME_RE.exec(value.trim());
  if (!match) {
    return null;
  }

  const dayKey = match[1];
  const parsedDay = parseDayKey(dayKey);
  if (!parsedDay) {
    return null;
  }

  const hour = Number(match[2]);
  const minute = Number(match[3]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }

  return new Date(
    parsedDay.getFullYear(),
    parsedDay.getMonth(),
    parsedDay.getDate(),
    hour,
    minute,
    0,
    0,
  ).getTime();
}
