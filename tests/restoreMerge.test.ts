import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createPlainBackup, type BackupData } from '../src/backup/format';
import { encryptBackupData } from '../src/backup/crypto';
import { mergeBackupData, prepareRestoreFile } from '../src/backup/restore';
import { MoneyDiaryDb } from '../src/data/db';
import { addEntry, getAllEntries } from '../src/data/entries';
import { loadAppSettings, updateAppSettings } from '../src/data/settings';

describe('restore preview and merge', () => {
  let database: MoneyDiaryDb;
  const day1 = new Date(2026, 11, 29, 10, 0).getTime();
  const day2 = new Date(2026, 11, 31, 15, 0).getTime();

  const backupData: BackupData = {
    entries: [
      {
        id: 'b-1',
        type: 'IN',
        mode: 'CASH',
        amountPaise: 50000,
        note: 'Backup cash sale',
        occurredAt: day1,
        dayKey: '2026-12-29',
        createdAt: day1,
        updatedAt: day1,
      },
      {
        id: 'b-2',
        type: 'OUT',
        mode: 'ONLINE',
        amountPaise: 12550,
        note: 'Backup online spend',
        occurredAt: day2,
        dayKey: '2026-12-31',
        createdAt: day2,
        updatedAt: day2,
      },
    ],
    settings: {
      language: 'en',
      lastBackupAt: day2,
      memoryPaise: 9999,
    },
  };

  beforeEach(() => {
    database = new MoneyDiaryDb(`test-restore-merge-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await database.delete();
  });

  it('computes accurate preview numbers without modifying the database', async () => {
    const plain = await createPlainBackup(backupData, day2);
    expect(plain.ok).toBe(true);
    if (!plain.ok) return;

    const prepared = await prepareRestoreFile(plain.data.content);
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;

    expect(prepared.data.preview).toMatchObject({
      entryCount: 2,
      dateRange: { startKey: '2026-12-29', endKey: '2026-12-31' },
      cashBalancePaise: 50000,
      onlineBalancePaise: -12550,
      totalBalancePaise: 37450,
      encrypted: false,
    });

    // Nothing written during preview
    const rows = await getAllEntries(database);
    expect(rows.ok && rows.data.length).toBe(0);
  });

  it('merges once, skips duplicates on second merge, keeps phone copy and phone settings', async () => {
    await updateAppSettings({ language: 'mr', memoryPaise: 1200 }, database);
    const local = await addEntry(
      { type: 'IN', mode: 'CASH', amountPaise: 30000, note: 'Phone entry', occurredAt: day2 },
      database,
      day2,
    );
    expect(local.ok).toBe(true);
    if (!local.ok) return;

    // Put a conflicting entry with the same ID as local phone entry, with a different amount
    const conflictBackup: BackupData = {
      ...backupData,
      entries: [
        ...backupData.entries,
        {
          ...local.data,
          amountPaise: 999999,
          note: 'Old backup copy',
        },
      ],
    };

    const firstMerge = await mergeBackupData(conflictBackup, database);
    expect(firstMerge).toEqual({ ok: true, data: { addedCount: 2, skippedCount: 1 } });

    // Merging the exact same file a second time adds nothing
    const secondMerge = await mergeBackupData(conflictBackup, database);
    expect(secondMerge).toEqual({ ok: true, data: { addedCount: 0, skippedCount: 3 } });

    const rows = await getAllEntries(database);
    expect(rows.ok).toBe(true);
    if (!rows.ok) return;
    expect(rows.data.length).toBe(3);

    // Phone copy wins on duplicate ID
    const keptLocal = rows.data.find((entry) => entry.id === local.data.id);
    expect(keptLocal?.amountPaise).toBe(30000);
    expect(keptLocal?.note).toBe('Phone entry');

    // Phone settings are preserved (not overwritten by backup's 'en' / 9999)
    const settings = await loadAppSettings(database);
    expect(settings.ok && settings.data.language).toBe('mr');
    expect(settings.ok && settings.data.memoryPaise).toBe(1200);
  });

  it('unlocks encrypted backup preview and refuses wrong password without changing DB', async () => {
    const encrypted = await encryptBackupData(backupData, 'pw1234', day2, 100_000);
    expect(encrypted.ok).toBe(true);
    if (!encrypted.ok) return;

    expect(await prepareRestoreFile(encrypted.data.content)).toEqual({
      ok: false,
      error: 'PASSWORD_REQUIRED',
    });
    expect(await prepareRestoreFile(encrypted.data.content, 'wrong')).toEqual({
      ok: false,
      error: 'WRONG_PASSWORD',
    });

    const prepared = await prepareRestoreFile(encrypted.data.content, 'pw1234');
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;
    expect(prepared.data.preview.encrypted).toBe(true);
    expect(prepared.data.preview.entryCount).toBe(2);

    const rows = await getAllEntries(database);
    expect(rows.ok && rows.data.length).toBe(0);
  });
});
