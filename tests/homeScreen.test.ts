import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { toDayKey } from '../src/core/dates';
import { MoneyDiaryDb } from '../src/data/db';
import { addEntry, getAllEntries } from '../src/data/entries';
import { buildHomeSummary, formatDisplayDate } from '../src/ui/screens/homeHelpers';

describe('Home screen summary and list helpers', () => {
  let database: MoneyDiaryDb;

  const dec30 = new Date(2026, 11, 30, 9, 0).getTime();
  const dec31a = new Date(2026, 11, 31, 10, 15).getTime();
  const dec31b = new Date(2026, 11, 31, 11, 40).getTime();
  const dec31c = new Date(2026, 11, 31, 12, 5).getTime();
  const todayKey = toDayKey(dec31a);

  beforeEach(() => {
    database = new MoneyDiaryDb(`test-home-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await database.delete();
  });

  it('starts in empty state with zero balances', () => {
    const summary = buildHomeSummary([], todayKey);
    expect(summary.hasAnyEntries).toBe(false);
    expect(summary.todayEntries).toEqual([]);
    expect(summary.all.total.balancePaise).toBe(0);
    expect(summary.today.total.balancePaise).toBe(0);
  });

  it('updates Total balance, Today balance, Cash/Online splits and today list after IN and OUT', async () => {
    // Yesterday's Cash IN counts toward Total balance only, not Today's balance or list
    await addEntry({ type: 'IN', mode: 'CASH', amountPaise: 730000, note: 'Opening', occurredAt: dec30 }, database, dec30);
    await addEntry({ type: 'IN', mode: 'CASH', amountPaise: 50000, note: 'Milk sale', occurredAt: dec31a }, database, dec31a);
    await addEntry({ type: 'IN', mode: 'ONLINE', amountPaise: 100000, note: '', occurredAt: dec31b }, database, dec31b);
    await addEntry({ type: 'OUT', mode: 'CASH', amountPaise: 30000, note: 'Tea', occurredAt: dec31c }, database, dec31c);

    const rows = await getAllEntries(database);
    expect(rows.ok).toBe(true);
    if (!rows.ok) return;

    const summary = buildHomeSummary(rows.data, todayKey);
    expect(summary.hasAnyEntries).toBe(true);
    expect(summary.todayEntries.length).toBe(3);
    expect(summary.todayEntries.map((e) => e.note)).toEqual(['Tea', '', 'Milk sale']);

    expect(summary.all.cash.balancePaise).toBe(750000);
    expect(summary.all.online.balancePaise).toBe(100000);
    expect(summary.all.total.balancePaise).toBe(850000);

    expect(summary.today.cash.balancePaise).toBe(20000);
    expect(summary.today.online.balancePaise).toBe(100000);
    expect(summary.today.total.inPaise).toBe(150000);
    expect(summary.today.total.outPaise).toBe(30000);
    expect(summary.today.total.balancePaise).toBe(120000);
  });

  it('distinguishes empty today list when older entries exist', async () => {
    await addEntry({ type: 'IN', mode: 'ONLINE', amountPaise: 50000, note: 'Old', occurredAt: dec30 }, database, dec30);
    const rows = await getAllEntries(database);
    expect(rows.ok).toBe(true);
    if (!rows.ok) return;

    const summary = buildHomeSummary(rows.data, todayKey);
    expect(summary.hasAnyEntries).toBe(true);
    expect(summary.todayEntries).toEqual([]);
    expect(summary.all.online.balancePaise).toBe(50000);
    expect(summary.today.total.balancePaise).toBe(0);
  });

  it('formats display dates with Western digits in English and Marathi', () => {
    expect(formatDisplayDate('2026-12-31', 'en')).toBe('31 Dec 2026');
    expect(formatDisplayDate('2026-12-31', 'mr')).toBe('31 डिसें 2026');
    expect(formatDisplayDate('bad-date', 'en')).toBe('bad-date');
  });
});
