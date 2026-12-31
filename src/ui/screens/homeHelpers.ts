import { parseDayKey } from '../../core/dates';
import {
  calculateDayTotals,
  calculateTotals,
  type MoneyTotals,
} from '../../core/money';
import type { EntryRecord } from '../../data/db';
import type { Language } from '../../i18n/t';

export interface HomeSummary {
  all: MoneyTotals;
  today: MoneyTotals;
  todayEntries: EntryRecord[];
  hasAnyEntries: boolean;
}

const MONTHS_EN = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

const MONTHS_MR = [
  'जाने', 'फेब्रु', 'मार्च', 'एप्रिल', 'मे', 'जून',
  'जुलै', 'ऑग', 'सप्टें', 'ऑक्टो', 'नोव्हें', 'डिसें',
] as const;

export function formatDisplayDate(dayKey: string, language: Language): string {
  const date = parseDayKey(dayKey);
  if (!date) {
    return dayKey;
  }

  const day = date.getDate();
  const monthNames = language === 'mr' ? MONTHS_MR : MONTHS_EN;
  const month = monthNames[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export function buildHomeSummary(
  entries: readonly EntryRecord[],
  todayKey: string,
): HomeSummary {
  const todayEntries = entries
    .filter((entry) => entry.dayKey === todayKey)
    .sort(
      (a, b) =>
        b.occurredAt - a.occurredAt ||
        b.createdAt - a.createdAt ||
        a.id.localeCompare(b.id),
    );

  return {
    all: calculateTotals(entries),
    today: calculateDayTotals(entries, todayKey),
    todayEntries,
    hasAnyEntries: entries.length > 0,
  };
}
