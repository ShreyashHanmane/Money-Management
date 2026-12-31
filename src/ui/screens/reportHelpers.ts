import {
  getRangeForFilter,
  isDayKeyInRange,
  type DateFilter,
  type DayRange,
} from '../../core/dates';
import { calculateTotals, type MoneyTotals } from '../../core/money';
import type { EntryRecord } from '../../data/db';

export interface ReportData {
  range: DayRange | null;
  entries: EntryRecord[];
  totals: MoneyTotals;
}

export function buildReportData(
  entries: readonly EntryRecord[],
  filter: DateFilter,
  now: Date | number,
  customRange?: DayRange,
): ReportData {
  const range = getRangeForFilter(filter, now, customRange);
  if (!range) {
    return { range: null, entries: [], totals: calculateTotals([]) };
  }

  const filtered = entries
    .filter((entry) => isDayKeyInRange(entry.dayKey, range))
    .sort(
      (a, b) =>
        b.occurredAt - a.occurredAt ||
        b.createdAt - a.createdAt ||
        a.id.localeCompare(b.id),
    );

  return {
    range,
    entries: filtered,
    totals: calculateTotals(filtered),
  };
}
