import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createCalculatorState,
  evaluateTokens,
  pressDigit,
  pressOperator,
} from '../src/core/calculator';
import {
  fromLocalDateTimeInputValue,
  toLocalDateTimeInputValue,
} from '../src/core/dates';
import { MoneyDiaryDb } from '../src/data/db';
import { addEntry, getBalancesSnapshot } from '../src/data/entries';
import {
  DEFAULT_PAYMENT_MODE,
  formatDateTimeSummary,
  formatEntryTitle,
  getCalcErrorKey,
  getSaveErrorKey,
  resolveEntryDisplayAmount,
} from '../src/ui/screens/entryHelpers';

describe('Entry screen helpers and flow', () => {
  let database: MoneyDiaryDb;

  beforeEach(() => {
    database = new MoneyDiaryDb(`test-entry-screen-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await database.delete();
  });

  it('defaults payment mode to CASH', () => {
    expect(DEFAULT_PAYMENT_MODE).toBe('CASH');
  });

  it('keeps title synced with typing and Save disabled at 0 or error', () => {
    let calc = createCalculatorState();
    let result = evaluateTokens(calc.tokens);
    expect(result.canSave).toBe(false);
    expect(formatEntryTitle('en', 'IN', result)).toBe('IN ₹0');
    expect(formatEntryTitle('mr', 'IN', result)).toBe('जमा ₹0');

    calc = pressDigit(calc, '2');
    calc = pressDigit(calc, '00');
    result = evaluateTokens(calc.tokens);
    expect(result.canSave).toBe(true);
    expect(formatEntryTitle('en', 'IN', result)).toBe('IN ₹200');

    calc = pressOperator(calc, '+');
    calc = pressDigit(calc, '5');
    calc = pressDigit(calc, '0');
    result = evaluateTokens(calc.tokens);
    expect(result.canSave).toBe(true);
    expect(formatEntryTitle('en', 'IN', result)).toBe('IN ₹250');
    expect(formatEntryTitle('mr', 'OUT', result)).toBe('खर्च ₹250');

    // Divide by zero disables Save and shows em-dash + error key
    let bad = createCalculatorState();
    bad = pressDigit(bad, '5');
    bad = pressOperator(bad, '÷');
    bad = pressDigit(bad, '0');
    const badResult = evaluateTokens(bad.tokens);
    expect(badResult.canSave).toBe(false);
    expect(resolveEntryDisplayAmount(badResult)).toBe('\u2014');
    expect(formatEntryTitle('en', 'IN', badResult)).toBe('IN \u2014');
    expect(getCalcErrorKey(badResult.error)).toBe('divideZero');
    expect(getCalcErrorKey('TOO_LARGE')).toBe('amountTooLarge');
    expect(getSaveErrorKey('STORAGE_FULL')).toBe('storageFullError');
    expect(getSaveErrorKey('DB_ERROR')).toBe('saveEntryError');
  });

  it('converts local date-time picker values safely without UTC drift', () => {
    const dt = new Date(2026, 11, 31, 19, 30, 0, 0).getTime();
    const formatted = toLocalDateTimeInputValue(dt);
    expect(formatted).toBe('2026-12-31T19:30');
    expect(fromLocalDateTimeInputValue(formatted)).toBe(dt);
    expect(fromLocalDateTimeInputValue('2026-02-29T10:00')).toBeNull();
    expect(fromLocalDateTimeInputValue('2026-12-31T25:00')).toBeNull();

    expect(formatDateTimeSummary('en', dt, false)).toBe('Now');
    expect(formatDateTimeSummary('mr', dt, false)).toBe('आत्ता');
    expect(formatDateTimeSummary('en', dt, true)).toBe('2026-12-31 19:30');
  });

  it('saves calculated result into IndexedDB with default CASH mode', async () => {
    let calc = createCalculatorState();
    calc = pressDigit(pressOperator(pressDigit(pressDigit(calc, '2'), '00'), '+'), '5');
    calc = pressDigit(calc, '0');
    const evaluated = evaluateTokens(calc.tokens);
    expect(evaluated.canSave && evaluated.amountPaise).toBe(25000);

    const occurredAt = new Date(2026, 11, 31, 10, 15).getTime();
    const saved = await addEntry(
      {
        type: 'IN',
        mode: DEFAULT_PAYMENT_MODE,
        amountPaise: evaluated.amountPaise!,
        note: 'दूध विक्री',
        occurredAt,
      },
      database,
    );
    expect(saved.ok).toBe(true);

    const balances = await getBalancesSnapshot('2026-12-31', database);
    expect(balances.ok && balances.data.all.cash.balancePaise).toBe(25000);
    expect(balances.ok && balances.data.all.online.balancePaise).toBe(0);
  });
});
