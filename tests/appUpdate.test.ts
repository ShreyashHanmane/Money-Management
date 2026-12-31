import 'fake-indexeddb/auto';
import Dexie, { type EntityTable } from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { MoneyDiaryDb, type EntryRecord } from '../src/data/db';
import { addEntry, getAllEntries } from '../src/data/entries';
import { loadAppSettings, updateAppSettings } from '../src/data/settings';
import { shouldShowUpdateBanner } from '../src/ui/components/updateHelpers';

class MoneyDiaryDbV2Sim extends Dexie {
  entries!: EntityTable<EntryRecord, 'id'>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      entries: 'id, dayKey, occurredAt',
      settings: 'id',
      safetyCopies: 'id',
    });
    this.version(2).stores({
      entries: 'id, dayKey, occurredAt',
      settings: 'id',
      safetyCopies: 'id',
      extraMeta: 'id',
    });
  }
}

describe('safe app update and data preservation', () => {
  const names: string[] = [];

  afterEach(async () => {
    while (names.length > 0) {
      const name = names.pop();
      if (name) {
        await Dexie.delete(name);
      }
    }
  });

  it('asks before reload only when an update is waiting and not dismissed', () => {
    expect(shouldShowUpdateBanner(false, false)).toBe(false);
    expect(shouldShowUpdateBanner(true, false)).toBe(true);
    expect(shouldShowUpdateBanner(true, true)).toBe(false);
  });

  it('keeps all entries and settings intact across app reload and Dexie version upgrade', async () => {
    const dbName = `test-update-${crypto.randomUUID()}`;
    names.push(dbName);
    const now = new Date(2026, 11, 31, 10, 0).getTime();

    const v1 = new MoneyDiaryDb(dbName);
    await addEntry(
      { type: 'IN', mode: 'CASH', amountPaise: 50000, note: 'दूध विक्री', occurredAt: now },
      v1,
      now,
    );
    await addEntry(
      { type: 'OUT', mode: 'ONLINE', amountPaise: 12050, note: 'Tea', occurredAt: now + 1000 },
      v1,
      now + 1000,
    );
    await updateAppSettings({ language: 'en', lastBackupAt: now, memoryPaise: 3000 }, v1);
    v1.close();

    // Simulate reload with same version
    const reopened = new MoneyDiaryDb(dbName);
    const afterReload = await getAllEntries(reopened);
    const settingsReload = await loadAppSettings(reopened);
    expect(afterReload.ok && afterReload.data.map((e) => e.note)).toEqual(['Tea', 'दूध विक्री']);
    expect(settingsReload.ok && settingsReload.data).toEqual({
      language: 'en',
      lastBackupAt: now,
      memoryPaise: 3000,
    });
    reopened.close();

    // Simulate future schema upgrade (v1 -> v2) keeping old entries intact
    const v2 = new MoneyDiaryDbV2Sim(dbName);
    const afterUpgrade = await v2.entries.toArray();
    expect(afterUpgrade.length).toBe(2);
    expect(afterUpgrade.map((e) => e.amountPaise).sort((a, b) => a - b)).toEqual([12050, 50000]);
    v2.close();
  });
});
