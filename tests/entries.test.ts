import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { toDayKey } from '../src/core/dates';
import { classifyDbError, MoneyDiaryDb } from '../src/data/db';
import {
  addEntry,
  deleteEntry,
  editEntry,
  getAllEntries,
  getBalancesSnapshot,
  getEntriesByDay,
  getEntriesInRange,
  getEntryById,
} from '../src/data/entries';
import {
  LANGUAGE_STORAGE_KEY,
  loadAppSettings,
  updateAppSettings,
  type StorageLike,
} from '../src/data/settings';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe('entries database CRUD and balances', () => {
  let database: MoneyDiaryDb;

  const dec30Morning = new Date(2026, 11, 30, 9, 30).getTime();
  const dec31Morning = new Date(2026, 11, 31, 10, 15).getTime();
  const dec31Noon = new Date(2026, 11, 31, 12, 5).getTime();

  beforeEach(() => {
    database = new MoneyDiaryDb(`test-money-diary-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await database.delete();
  });

  it('adds, edits, reads, and deletes entries while updating balances accurately', async () => {
    const todayKey = toDayKey(dec31Morning);

    // 1. Empty state
    const emptyBalances = await getBalancesSnapshot(todayKey, database);
    expect(emptyBalances).toEqual({
      ok: true,
      data: {
        all: {
          cash: { inPaise: 0, outPaise: 0, balancePaise: 0 },
          online: { inPaise: 0, outPaise: 0, balancePaise: 0 },
          total: { inPaise: 0, outPaise: 0, balancePaise: 0 },
        },
        today: {
          cash: { inPaise: 0, outPaise: 0, balancePaise: 0 },
          online: { inPaise: 0, outPaise: 0, balancePaise: 0 },
          total: { inPaise: 0, outPaise: 0, balancePaise: 0 },
        },
      },
    });

    // 2. Add entries across yesterday and today, Cash and Online
    const e1 = await addEntry(
      { type: 'IN', mode: 'CASH', amountPaise: 50000, note: 'दूध विक्री', occurredAt: dec30Morning },
      database,
      dec30Morning,
    );
    const e2 = await addEntry(
      { type: 'IN', mode: 'ONLINE', amountPaise: 100000, note: '', occurredAt: dec31Morning },
      database,
      dec31Morning,
    );
    const e3 = await addEntry(
      { type: 'OUT', mode: 'CASH', amountPaise: 30000, note: 'Tea', occurredAt: dec31Noon },
      database,
      dec31Noon,
    );
    expect(e1.ok && e2.ok && e3.ok).toBe(true);
    if (!e1.ok || !e2.ok || !e3.ok) return;

    expect(e1.data.dayKey).toBe('2026-12-30');
    expect(e2.data.dayKey).toBe('2026-12-31');

    const afterAdd = await getBalancesSnapshot(todayKey, database);
    expect(afterAdd.ok).toBe(true);
    if (!afterAdd.ok) return;
    expect(afterAdd.data.all.cash.balancePaise).toBe(20000);
    expect(afterAdd.data.all.online.balancePaise).toBe(100000);
    expect(afterAdd.data.all.total.balancePaise).toBe(120000);
    expect(afterAdd.data.today.cash.balancePaise).toBe(-30000);
    expect(afterAdd.data.today.online.balancePaise).toBe(100000);
    expect(afterAdd.data.today.total.balancePaise).toBe(70000);

    // 3. Edit entry (switch mode CASH -> ONLINE and amount 300 -> 200)
    const edited = await editEntry(
      e3.data.id,
      { type: 'OUT', mode: 'ONLINE', amountPaise: 20000, note: 'चहा', occurredAt: dec31Noon },
      database,
      dec31Noon + 5000,
    );
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    expect(edited.data.createdAt).toBe(e3.data.createdAt);
    expect(edited.data.updatedAt).toBe(dec31Noon + 5000);

    const afterEdit = await getBalancesSnapshot(todayKey, database);
    expect(afterEdit.ok).toBe(true);
    if (!afterEdit.ok) return;
    expect(afterEdit.data.all.cash.balancePaise).toBe(50000);
    expect(afterEdit.data.all.online.balancePaise).toBe(80000);
    expect(afterEdit.data.all.total.balancePaise).toBe(130000);
    expect(afterEdit.data.today.cash.balancePaise).toBe(0);
    expect(afterEdit.data.today.online.balancePaise).toBe(80000);
    expect(afterEdit.data.today.total.balancePaise).toBe(80000);

    // 4. Read helpers (all, by day, by range, by id) sorted newest first
    const all = await getAllEntries(database);
    expect(all.ok && all.data.map((x) => x.id)).toEqual([e3.data.id, e2.data.id, e1.data.id]);

    const todayList = await getEntriesByDay('2026-12-31', database);
    expect(todayList.ok && todayList.data.map((x) => x.id)).toEqual([e3.data.id, e2.data.id]);

    const rangeList = await getEntriesInRange({ startKey: '2026-12-30', endKey: '2026-12-30' }, database);
    expect(rangeList.ok && rangeList.data.map((x) => x.id)).toEqual([e1.data.id]);

    const one = await getEntryById(e2.data.id, database);
    expect(one.ok && one.data?.amountPaise).toBe(100000);

    // 5. Delete entry
    const deleted = await deleteEntry(e2.data.id, database);
    expect(deleted).toEqual({ ok: true, data: true });

    const missing = await getEntryById(e2.data.id, database);
    expect(missing).toEqual({ ok: true, data: null });

    const afterDelete = await getBalancesSnapshot(todayKey, database);
    expect(afterDelete.ok).toBe(true);
    if (!afterDelete.ok) return;
    expect(afterDelete.data.all.cash.balancePaise).toBe(50000);
    expect(afterDelete.data.all.online.balancePaise).toBe(-20000);
    expect(afterDelete.data.all.total.balancePaise).toBe(30000);
    expect(afterDelete.data.today.total.balancePaise).toBe(-20000);
  });

  it('rejects invalid entries and missing ids safely', async () => {
    const zeroAmount = await addEntry(
      { type: 'IN', mode: 'CASH', amountPaise: 0, occurredAt: dec31Morning },
      database,
    );
    expect(zeroAmount).toEqual({ ok: false, error: 'INVALID_INPUT' });

    const floatAmount = await addEntry(
      { type: 'IN', mode: 'CASH', amountPaise: 10.5, occurredAt: dec31Morning },
      database,
    );
    expect(floatAmount).toEqual({ ok: false, error: 'INVALID_INPUT' });

    const longNote = await addEntry(
      { type: 'IN', mode: 'CASH', amountPaise: 100, note: 'a'.repeat(201), occurredAt: dec31Morning },
      database,
    );
    expect(longNote).toEqual({ ok: false, error: 'INVALID_INPUT' });

    const missingEdit = await editEntry(
      'does-not-exist',
      { type: 'IN', mode: 'CASH', amountPaise: 100, occurredAt: dec31Morning },
      database,
    );
    expect(missingEdit).toEqual({ ok: false, error: 'NOT_FOUND' });

    const missingDelete = await deleteEntry('does-not-exist', database);
    expect(missingDelete).toEqual({ ok: false, error: 'NOT_FOUND' });

    const badRange = await getEntriesInRange(
      { startKey: '2026-12-31', endKey: '2026-12-01' },
      database,
    );
    expect(badRange).toEqual({ ok: false, error: 'INVALID_INPUT' });
  });

  it('classifies quota errors as STORAGE_FULL', () => {
    const quotaError = new Error('Storage limit exceeded');
    quotaError.name = 'QuotaExceededError';
    expect(classifyDbError(quotaError)).toBe('STORAGE_FULL');
    expect(classifyDbError(new Error('other error'))).toBe('DB_ERROR');
  });

  it('carries over saved localStorage language into Dexie settings and updates both', async () => {
    const storage = createMemoryStorage({ [LANGUAGE_STORAGE_KEY]: 'en' });
    const loaded = await loadAppSettings(database, storage);
    expect(loaded).toEqual({
      ok: true,
      data: { language: 'en', lastBackupAt: null, memoryPaise: 0 },
    });

    const updated = await updateAppSettings(
      { language: 'mr', lastBackupAt: dec31Noon, memoryPaise: 25000 },
      database,
      storage,
    );
    expect(updated).toEqual({
      ok: true,
      data: { language: 'mr', lastBackupAt: dec31Noon, memoryPaise: 25000 },
    });
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe('mr');
  });
});
