import type { CalcError, CalculatorResult } from '../../core/calculator';
import { formatTimeHHMM, toDayKey } from '../../core/dates';
import { formatPaise, type EntryType, type PaymentMode } from '../../core/money';
import type { DataErrorCode } from '../../data/db';
import { translate, type Language, type TranslationKey } from '../../i18n/t';

export const DEFAULT_PAYMENT_MODE: PaymentMode = 'CASH';
const EM_DASH = '\u2014';

export function getCalcErrorKey(error: CalcError | null): TranslationKey | null {
  if (error === 'DIVIDE_BY_ZERO') {
    return 'divideZero';
  }
  if (error === 'TOO_LARGE') {
    return 'amountTooLarge';
  }
  return null;
}

export function getSaveErrorKey(error: DataErrorCode): TranslationKey {
  if (error === 'STORAGE_FULL') {
    return 'storageFullError';
  }
  return 'saveEntryError';
}

export function resolveEntryDisplayAmount(result: CalculatorResult): string {
  if (!result.ok || result.amountPaise === null) {
    return EM_DASH;
  }
  return formatPaise(result.amountPaise);
}

export function formatEntryTitle(
  language: Language,
  type: EntryType,
  result: CalculatorResult,
): string {
  const typeLabel = translate(language, type === 'IN' ? 'in' : 'out');
  const amountText = resolveEntryDisplayAmount(result);
  return `${typeLabel} ${amountText}`;
}

export function formatDateTimeSummary(
  language: Language,
  timestamp: number,
  isCustomDate: boolean,
): string {
  if (!isCustomDate) {
    return translate(language, 'now');
  }
  return `${toDayKey(timestamp)} ${formatTimeHHMM(timestamp)}`;
}
