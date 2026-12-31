import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { createPlainBackup, verifyPlainBackup } from '../src/backup/format';
import { toDayKey } from '../src/core/dates';
import { calculateTotals } from '../src/core/money';
import { MoneyDiaryDb, type EntryRecord } from '../src/data/db';
import { buildReportCsv, UTF8_BOM } from '../src/report/csv';
import { paginateReportEntries } from '../src/report/pdf';
import { buildHomeSummary } from '../src/ui/screens/homeHelpers';
import { buildReportData } from '../src/ui/screens/reportHelpers';

function generateEntries(count: number, baseMs: number): EntryRecord[] {
  const entries: EntryRecord[] = [];
  for (let i = 0; i < count; i += 1) {
    const dayOffset = i % 365;
    const date = new Date(baseMs - dayOffset * 86_400_000);
    const ts = date.getTime() + (i % 60) * 1000;
    entries.push({
      id: `scale-${i}`,
      type: i % 3 === 0 ? 'OUT' : 'IN',
      mode: i % 2 === 0 ? 'CASH' : 'ONLINE',
      amountPaise: ((i * 7919) % 500_000) + 100,
      note: i % 2 === 0 ? `दूध विक्री ${i}` : `Sale item ${i}`,
      occurredAt: ts,
      dayKey: toDayKey(ts),
      createdAt: ts,
      updatedAt: ts,
    });
  }
  return entries;
}

describe('5,000 entries performance and integrity', () => {
  const dbNames: string[] = [];

  afterEach(async () => {
    while (dbNames.length > 0) {
      const name = dbNames.pop();
      if (name) {
        const temp = new MoneyDiaryDb(name);
        await temp.delete();
      }
    }
  });

  it('stores, totals, filters, backs up, exports CSV, and paginates 5,000 entries cleanly and fast', async () => {
    const baseMs = new Date(2026, 11, 31, 12, 0, 0).getTime();
    const todayKey = toDayKey(baseMs);
    const generated = generateEntries(5000, baseMs);

    const dbName = `test-scale-5000-${crypto.randomUUID()}`;
    dbNames.push(dbName);
    const database = new MoneyDiaryDb(dbName);

    await database.entries.bulkAdd(generated);
    const loaded = await database.entries.toArray();
    expect(loaded.length).toBe(5000);

    // 1. Totals, Home summary, and Month report performance
    const startCalc = performance.now();
    const totals = calculateTotals(loaded);
    const home = buildHomeSummary(loaded, todayKey);
    const monthReport = buildReportData(loaded, 'month', baseMs);
    const calcElapsedMs = performance.now() - startCalc;

    expect(totals.total.balancePaise).toBe(
      totals.cash.balancePaise + totals.online.balancePaise,
    );
    expect(home.hasAnyEntries).toBe(true);
    expect(monthReport.entries.length).toBeGreaterThan(0);
    expect(calcElapsedMs).toBeLessThan(2000);

    // 2. CSV export handles 5,000 rows cleanly
    const csv = buildReportCsv(loaded, 'mr');
    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    const csvLines = csv.slice(1).trimEnd().split('\r\n');
    expect(csvLines.length).toBe(5001);

    // 3. PDF pagination preserves every single row of 5,000
    const pages = paginateReportEntries(loaded);
    expect(pages.flat().length).toBe(5000);

    // 4. Plain backup + SHA-256 verification round-trip for 5,000 rows
    const backup = await createPlainBackup(
      {
        entries: loaded,
        settings: { language: 'mr', lastBackupAt: baseMs, memoryPaise: 0 },
      },
      baseMs,
    );
    expect(backup.ok).toBe(true);
    if (!backup.ok) return;

    const verified = await verifyPlainBackup(backup.data.content);
    expect(verified.ok).toBe(true);
    if (!verified.ok) return;
    expect(verified.data.data.entries.length).toBe(5000);
  }, 20_000);
});
