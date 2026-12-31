import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { BackupData } from '../src/backup/format';
import { replaceAllWithSafetyCopy, restoreSafetyCopy } from '../src/backup/restore';
import { MoneyDiaryDb, SAFETY_COPY_ROW_ID } from '../src/data/db';
import { addEntry, getAllEntries } from '../src/data/entries';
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

describe('replace all, safety copy, and atomic rollback', () => {
  let database: MoneyDiaryDb;
  const t1 = new Date(2026, 11, 30, 9, 0).getTime();
  const t2 = new Date(2026, 11, 31, 14, 0).getTime();

  const newBackup: BackupData = {
    entries: [
      {
        id: 'new-1',
        type: 'IN',
        mode: 'ONLINE',
        amountPaise: 90000,
        note: 'Restored online',
        occurredAt: t2,
        dayKey: '2026-12-31',
        createdAt: t2,
        updatedAt: t2,
      },
    ],
    settings: {
      language: 'en',
      lastBackupAt: t2,
      memoryPaise: 4400,
    },
  };

  beforeEach(() => {
    database = new MoneyDiaryDb(`test-replace-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await database.delete();
  });

  it('rolls back completely when an error occurs in the middle of Replace all', async () => {
    const storage = createMemoryStorage({ [LANGUAGE_STORAGE_KEY]: 'mr' });
    await updateAppSettings({ language: 'mr', memoryPaise: 1500 }, database, storage);
    const oldEntry = await addEntry(
      { type: 'IN', mode: 'CASH', amountPaise: 50000, note: 'Keep me safe', occurredAt: t1 },
      database,
      t1,
    );
    expect(oldEntry.ok).toBe(true);

    const quotaError = new Error('Quota exceeded');
    quotaError.name = 'QuotaExceededError';

    const failed = await replaceAllWithSafetyCopy(newBackup, {
      database,
      storage,
      now: t2,
      beforeWriteEntries: () => {
        throw quotaError;
      },
    });
    expect(failed).toEqual({ ok: false, error: 'STORAGE_FULL' });

    // Old entries, settings, localStorage language, and empty safetyCopies stay intact
    const entries = await getAllEntries(database);
    expect(entries.ok && entries.data.map((e) => e.note)).toEqual(['Keep me safe']);

    const settings = await loadAppSettings(database, storage);
    expect(settings.ok && settings.data.language).toBe('mr');
    expect(settings.ok && settings.data.memoryPaise).toBe(1500);
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe('mr');
    expect(await database.safetyCopies.get(SAFETY_COPY_ROW_ID)).toBeUndefined();
  });

  it('saves a safety copy, replaces all entries and settings, then restores safety copy cleanly', async () => {
    const storage = createMemoryStorage({ [LANGUAGE_STORAGE_KEY]: 'mr' });
    await updateAppSettings({ language: 'mr', memoryPaise: 1500 }, database, storage);
    const oldEntry = await addEntry(
      { type: 'OUT', mode: 'CASH', amountPaise: 25000, note: 'Original tea', occurredAt: t1 },
      database,
      t1,
    );
    expect(oldEntry.ok).toBe(true);
    if (!oldEntry.ok) return;

    const replaced = await replaceAllWithSafetyCopy(newBackup, {
      database,
      storage,
      now: t2,
    });
    expect(replaced.ok).toBe(true);
    if (!replaced.ok) return;
    expect(replaced.data.replacedCount).toBe(1);

    const afterReplaceEntries = await getAllEntries(database);
    expect(afterReplaceEntries.ok && afterReplaceEntries.data.map((e) => e.id)).toEqual(['new-1']);

    const afterReplaceSettings = await loadAppSettings(database, storage);
    expect(afterReplaceSettings.ok && afterReplaceSettings.data.language).toBe('en');
    expect(afterReplaceSettings.ok && afterReplaceSettings.data.memoryPaise).toBe(4400);
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');

    const safetyRow = await database.safetyCopies.get(SAFETY_COPY_ROW_ID);
    expect(safetyRow?.entries.map((e) => e.id)).toEqual([oldEntry.data.id]);

    // Restore safety copy brings back original entries + settings and clears safety row
    const restored = await restoreSafetyCopy(database, storage);
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.data.restoredCount).toBe(1);

    const backEntries = await getAllEntries(database);
    expect(backEntries.ok && backEntries.data.map((e) => e.note)).toEqual(['Original tea']);

    const backSettings = await loadAppSettings(database, storage);
    expect(backSettings.ok && backSettings.data.language).toBe('mr');
    expect(backSettings.ok && backSettings.data.memoryPaise).toBe(1500);
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe('mr');
    expect(await database.safetyCopies.get(SAFETY_COPY_ROW_ID)).toBeUndefined();
  });

  it('returns NOT_FOUND when no safety copy exists', async () => {
    expect(await restoreSafetyCopy(database, createMemoryStorage())).toEqual({
      ok: false,
      error: 'NOT_FOUND',
    });
  });
});
