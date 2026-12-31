import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { runBackupAction, type BuiltBackupFile } from '../src/backup/backup';
import {
  mergeBackupData,
  prepareRestoreFile,
  replaceAllWithSafetyCopy,
} from '../src/backup/restore';
import { toDayKey } from '../src/core/dates';
import { calculateDayTotals, calculateTotals, MAX_ENTRY_PAISE } from '../src/core/money';
import { MoneyDiaryDb } from '../src/data/db';
import { addEntry, getAllEntries } from '../src/data/entries';
import {
  LANGUAGE_STORAGE_KEY,
  loadAppSettings,
  updateAppSettings,
  type StorageLike,
} from '../src/data/settings';

function createMemoryStorage(): StorageLike & { clear: () => void } {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    clear: () => {
      data.clear();
    },
  };
}

describe('full backup, clear all data, and restore round-trip', () => {
  const databases: MoneyDiaryDb[] = [];

  function openFreshDb(name: string): MoneyDiaryDb {
    const instance = new MoneyDiaryDb(name);
    databases.push(instance);
    return instance;
  }

  afterEach(async () => {
    while (databases.length > 0) {
      const db = databases.pop();
      if (db) {
        await db.delete();
      }
    }
  });

  it('restores every entry, note, setting, and balance after full wipe (plain and password-locked)', async () => {
    const dbName = `test-full-backup-${crypto.randomUUID()}`;
    const storage = createMemoryStorage();
    const sourceDb = openFreshDb(dbName);

    const d1 = new Date(2026, 11, 29, 9, 15).getTime();
    const d2 = new Date(2026, 11, 30, 14, 45).getTime();
    const d3 = new Date(2026, 11, 31, 10, 5).getTime();
    const d4 = new Date(2026, 11, 31, 18, 30).getTime();
    const backupTime = new Date(2026, 11, 31, 19, 30).getTime();
    const todayKey = toDayKey(d4);

    // Seed diverse entries: Marathi, English, empty note, 200-char note, paise, max entry
    const maxNote = 'न'.repeat(200);
    await addEntry({ type: 'IN', mode: 'CASH', amountPaise: 125050, note: 'दूध विक्री', occurredAt: d1 }, sourceDb, d1);
    await addEntry({ type: 'IN', mode: 'ONLINE', amountPaise: 450005, note: 'UPI payment', occurredAt: d2 }, sourceDb, d2);
    await addEntry({ type: 'OUT', mode: 'CASH', amountPaise: 30000, note: '', occurredAt: d3 }, sourceDb, d3);
    await addEntry({ type: 'OUT', mode: 'ONLINE', amountPaise: 120075, note: maxNote, occurredAt: d4 }, sourceDb, d4);
    await addEntry({ type: 'IN', mode: 'CASH', amountPaise: MAX_ENTRY_PAISE, note: 'Max check', occurredAt: d4 + 1000 }, sourceDb, d4 + 1000);

    await updateAppSettings(
      { language: 'en', memoryPaise: 75050, lastBackupAt: backupTime - 86_400_000 },
      sourceDb,
      storage,
    );

    const origEntriesResult = await getAllEntries(sourceDb);
    const origSettingsResult = await loadAppSettings(sourceDb, storage);
    expect(origEntriesResult.ok && origSettingsResult.ok).toBe(true);
    if (!origEntriesResult.ok || !origSettingsResult.ok) return;

    const origEntries = origEntriesResult.data;
    const origTotals = calculateTotals(origEntries);
    const origToday = calculateDayTotals(origEntries, todayKey);

    // Create plain backup
    const plainFiles: BuiltBackupFile[] = [];
    const plainRes = await runBackupAction({
      method: 'download',
      password: '',
      database: sourceDb,
      now: backupTime,
      downloader: (file) => {
        plainFiles.push(file);
        return true;
      },
    });
    expect(plainRes.ok && !plainRes.encrypted).toBe(true);
    const plainContent = plainFiles[0].content;

    // Create password-locked backup (real 600,000 PBKDF2 rounds)
    const lockedFiles: BuiltBackupFile[] = [];
    const lockedRes = await runBackupAction({
      method: 'download',
      password: 'FullFlow#Password2026',
      database: sourceDb,
      now: backupTime + 60_000,
      downloader: (file) => {
        lockedFiles.push(file);
        return true;
      },
    });
    expect(lockedRes.ok && lockedRes.encrypted).toBe(true);
    const lockedContent = lockedFiles[0].content;
    expect(lockedContent).not.toContain('दूध विक्री');
    expect(lockedContent).not.toContain('FullFlow#Password2026');

    const snapshotSettings = await loadAppSettings(sourceDb, storage);
    expect(snapshotSettings.ok).toBe(true);
    if (!snapshotSettings.ok) return;

    // --- WIPE #1: Simulate clearing all browser site data ---
    await sourceDb.delete();
    storage.clear();

    const wipedDb1 = openFreshDb(`${dbName}-wiped-1`);
    expect((await getAllEntries(wipedDb1)).ok && (await getAllEntries(wipedDb1)) ).toMatchObject({
      ok: true,
      data: [],
    });
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull();

    // Restore PLAIN backup via preview + Replace all
    const plainPrepared = await prepareRestoreFile(plainContent);
    expect(plainPrepared.ok).toBe(true);
    if (!plainPrepared.ok) return;
    expect(plainPrepared.data.preview).toMatchObject({
      entryCount: 5,
      dateRange: { startKey: '2026-12-29', endKey: '2026-12-31' },
      cashBalancePaise: origTotals.cash.balancePaise,
      onlineBalancePaise: origTotals.online.balancePaise,
      totalBalancePaise: origTotals.total.balancePaise,
    });

    const plainReplaced = await replaceAllWithSafetyCopy(plainPrepared.data.unlocked.data, {
      database: wipedDb1,
      storage,
      now: backupTime + 120_000,
    });
    expect(plainReplaced.ok).toBe(true);

    const restoredPlainEntries = await getAllEntries(wipedDb1);
    expect(restoredPlainEntries.ok).toBe(true);
    if (!restoredPlainEntries.ok) return;
    expect(restoredPlainEntries.data).toEqual(origEntries);
    expect(calculateTotals(restoredPlainEntries.data)).toEqual(origTotals);
    expect(calculateDayTotals(restoredPlainEntries.data, todayKey)).toEqual(origToday);

    const restoredPlainSettings = await loadAppSettings(wipedDb1, storage);
    expect(restoredPlainSettings.ok).toBe(true);
    if (!restoredPlainSettings.ok) return;
    expect(restoredPlainSettings.data.language).toBe('en');
    expect(restoredPlainSettings.data.memoryPaise).toBe(75050);
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');

    // --- WIPE #2: Simulate fresh phone restore with PASSWORD-LOCKED backup ---
    storage.clear();
    const wipedDb2 = openFreshDb(`${dbName}-wiped-2`);

    expect(await prepareRestoreFile(lockedContent, 'WrongPassword')).toEqual({
      ok: false,
      error: 'WRONG_PASSWORD',
    });
    expect(await getAllEntries(wipedDb2)).toEqual({ ok: true, data: [] });

    const lockedPrepared = await prepareRestoreFile(lockedContent, 'FullFlow#Password2026');
    expect(lockedPrepared.ok).toBe(true);
    if (!lockedPrepared.ok) return;
    expect(lockedPrepared.data.preview.totalBalancePaise).toBe(origTotals.total.balancePaise);

    const lockedReplaced = await replaceAllWithSafetyCopy(lockedPrepared.data.unlocked.data, {
      database: wipedDb2,
      storage,
      now: backupTime + 180_000,
    });
    expect(lockedReplaced.ok).toBe(true);

    const restoredLockedEntries = await getAllEntries(wipedDb2);
    expect(restoredLockedEntries.ok).toBe(true);
    if (!restoredLockedEntries.ok) return;
    expect(restoredLockedEntries.data).toEqual(origEntries);
    expect(calculateTotals(restoredLockedEntries.data)).toEqual(origTotals);
    expect(calculateDayTotals(restoredLockedEntries.data, todayKey)).toEqual(origToday);

    const restoredLockedSettings = await loadAppSettings(wipedDb2, storage);
    expect(restoredLockedSettings.ok).toBe(true);
    if (!restoredLockedSettings.ok) return;
    // The file captured lastBackupAt as it was when lockedRes built the file (backupTime),
    // before runBackupAction updated sourceDb afterward to backupTime + 60_000.
    expect(restoredLockedSettings.data).toEqual({
      language: snapshotSettings.data.language,
      memoryPaise: snapshotSettings.data.memoryPaise,
      lastBackupAt: backupTime,
    });
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');

    // Also verify Merge path on a blank DB brings back all 5 exact entries & totals
    const wipedDb3 = openFreshDb(`${dbName}-wiped-3`);
    const merged = await mergeBackupData(lockedPrepared.data.unlocked.data, wipedDb3);
    expect(merged).toEqual({ ok: true, data: { addedCount: 5, skippedCount: 0 } });
    const mergedEntries = await getAllEntries(wipedDb3);
    expect(mergedEntries.ok && mergedEntries.data).toEqual(origEntries);
  }, 20_000);
});
