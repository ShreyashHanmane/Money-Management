import { describe, expect, it } from 'vitest';
import type { EntryRecord } from '../src/data/db';
import { buildReportData } from '../src/ui/screens/reportHelpers';

function makeEntry(
  id: string,
  dayKey: string,
  hour: number,
  type: 'IN' | 'OUT',
  mode: 'CASH' | 'ONLINE',
  amountPaise: number,
  note = '',
): EntryRecord {
  const [y, m, d] = dayKey.split('-').map(Number);
  const ts = new Date(y, m - 1, d, hour, 0).getTime();
  return { id, type, mode, amountPaise, note, occurredAt: ts, dayKey, createdAt: ts, updatedAt: ts };
}

describe('report filters and hand-counted totals', () => {
  // Reference "now": Thursday 31 Dec 2026
  // Week (Mon-Sun): 2026-12-28 to 2027-01-03
  // Month: 2026-12-01 to 2026-12-31
  const now = new Date(2026, 11, 31, 18, 0).getTime();

  const entries: EntryRecord[] = [
    // Previous month (Nov)
    makeEntry('nov', '2026-11-30', 10, 'IN', 'CASH', 100000, 'Nov cash'),
    // Early Dec (in Month, outside Week)
    makeEntry('dec10', '2026-12-10', 11, 'IN', 'ONLINE', 200000, 'Dec online'),
    makeEntry('dec27', '2026-12-27', 20, 'OUT', 'CASH', 25000, 'Sunday before week'),
    // This Week (Mon 28 Dec)
    makeEntry('dec28', '2026-12-28', 9, 'IN', 'CASH', 40000, 'Monday cash'),
    // Today (Thu 31 Dec)
    makeEntry('dec31a', '2026-12-31', 10, 'IN', 'CASH', 50000, 'Milk sale'),
    makeEntry('dec31b', '2026-12-31', 11, 'IN', 'ONLINE', 100000, 'UPI'),
    makeEntry('dec31c', '2026-12-31', 12, 'OUT', 'CASH', 30000, 'Tea'),
    // Next month / still this Sunday (Sun 3 Jan 2027)
    makeEntry('jan03', '2027-01-03', 14, 'OUT', 'ONLINE', 15000, 'Future Sunday'),
  ];

  it('matches hand-counted totals for Today', () => {
    const report = buildReportData(entries, 'today', now);
    expect(report.range).toEqual({ startKey: '2026-12-31', endKey: '2026-12-31' });
    expect(report.entries.map((e) => e.id)).toEqual(['dec31c', 'dec31b', 'dec31a']);
    expect(report.totals).toEqual({
      cash: { inPaise: 50000, outPaise: 30000, balancePaise: 20000 },
      online: { inPaise: 100000, outPaise: 0, balancePaise: 100000 },
      total: { inPaise: 150000, outPaise: 30000, balancePaise: 120000 },
    });
  });

  it('matches hand-counted totals for Week (Monday start, crossing year end)', () => {
    const report = buildReportData(entries, 'week', now);
    expect(report.range).toEqual({ startKey: '2026-12-28', endKey: '2027-01-03' });
    expect(report.entries.map((e) => e.id)).toEqual([
      'jan03', 'dec31c', 'dec31b', 'dec31a', 'dec28',
    ]);
    // Cash: IN 400 + 500 = 900, OUT 300, bal 600
    // Online: IN 1000, OUT 150, bal 850
    // Total: IN 1900, OUT 450, bal 1450
    expect(report.totals).toEqual({
      cash: { inPaise: 90000, outPaise: 30000, balancePaise: 60000 },
      online: { inPaise: 100000, outPaise: 15000, balancePaise: 85000 },
      total: { inPaise: 190000, outPaise: 45000, balancePaise: 145000 },
    });
  });

  it('matches hand-counted totals for Month (December 2026)', () => {
    const report = buildReportData(entries, 'month', now);
    expect(report.range).toEqual({ startKey: '2026-12-01', endKey: '2026-12-31' });
    expect(report.entries.length).toBe(6);
    // Cash: IN 400 + 500 = 900, OUT 250 + 300 = 550, bal 350
    // Online: IN 2000 + 1000 = 3000, OUT 0, bal 3000
    // Total: IN 3900, OUT 550, bal 3350
    expect(report.totals).toEqual({
      cash: { inPaise: 90000, outPaise: 55000, balancePaise: 35000 },
      online: { inPaise: 300000, outPaise: 0, balancePaise: 300000 },
      total: { inPaise: 390000, outPaise: 55000, balancePaise: 335000 },
    });
  });

  it('matches hand-counted totals for Custom range and rejects invalid ranges', () => {
    const report = buildReportData(entries, 'custom', now, {
      startKey: '2026-11-30',
      endKey: '2026-12-10',
    });
    expect(report.entries.map((e) => e.id)).toEqual(['dec10', 'nov']);
    expect(report.totals).toEqual({
      cash: { inPaise: 100000, outPaise: 0, balancePaise: 100000 },
      online: { inPaise: 200000, outPaise: 0, balancePaise: 200000 },
      total: { inPaise: 300000, outPaise: 0, balancePaise: 300000 },
    });

    const invalid = buildReportData(entries, 'custom', now, {
      startKey: '2026-12-31',
      endKey: '2026-12-01',
    });
    expect(invalid.range).toBeNull();
    expect(invalid.entries).toEqual([]);
    expect(invalid.totals.total.balancePaise).toBe(0);
  });
});
