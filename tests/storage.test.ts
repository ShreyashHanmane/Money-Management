import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MoneyDiaryDb } from '../src/data/db';
import { addEntry, getAllEntries } from '../src/data/entries';
import {
  getStoragePersistenceStatus,
  requestPersistentStorage,
} from '../src/data/storage';

describe('persistent storage request', () => {
  let database: MoneyDiaryDb;

  beforeEach(() => {
    database = new MoneyDiaryDb(`test-storage-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await database.delete();
  });

  it('returns granted and saves entries when browser says yes', async () => {
    const persisted = vi.fn(async () => false);
    const persist = vi.fn(async () => true);

    const status = await requestPersistentStorage({ persisted, persist });
    expect(status).toBe('granted');
    expect(persisted).toHaveBeenCalledTimes(1);
    expect(persist).toHaveBeenCalledTimes(1);

    const saved = await addEntry(
      { type: 'IN', mode: 'CASH', amountPaise: 50000, note: 'Milk sale', occurredAt: Date.now() },
      database,
    );
    expect(saved.ok).toBe(true);
    const list = await getAllEntries(database);
    expect(list.ok && list.data.length).toBe(1);
  });

  it('returns denied and still saves entries when browser says no', async () => {
    const persisted = vi.fn(async () => false);
    const persist = vi.fn(async () => false);

    const status = await requestPersistentStorage({ persisted, persist });
    expect(status).toBe('denied');
    expect(persist).toHaveBeenCalledTimes(1);

    const saved = await addEntry(
      { type: 'OUT', mode: 'ONLINE', amountPaise: 15000, note: 'Tea', occurredAt: Date.now() },
      database,
    );
    expect(saved.ok).toBe(true);
    const list = await getAllEntries(database);
    expect(list.ok && list.data.length).toBe(1);
  });

  it('skips calling persist() when storage is already persistent', async () => {
    const persisted = vi.fn(async () => true);
    const persist = vi.fn(async () => false);

    const status = await requestPersistentStorage({ persisted, persist });
    expect(status).toBe('granted');
    expect(persist).not.toHaveBeenCalled();
  });

  it('handles unsupported browsers and thrown errors safely', async () => {
    expect(await requestPersistentStorage(null)).toBe('unsupported');
    expect(await requestPersistentStorage({})).toBe('unsupported');
    expect(
      await requestPersistentStorage({
        persisted: async () => {
          throw new Error('blocked');
        },
        persist: async () => true,
      }),
    ).toBe('error');
    expect(
      await requestPersistentStorage({
        persisted: async () => false,
        persist: async () => {
          throw new Error('denied internally');
        },
      }),
    ).toBe('error');
  });

  it('checks current persistence status without prompting', async () => {
    expect(await getStoragePersistenceStatus(null)).toBe('unsupported');
    expect(await getStoragePersistenceStatus({ persisted: async () => true })).toBe('granted');
    expect(await getStoragePersistenceStatus({ persisted: async () => false })).toBe('not-granted');
    expect(
      await getStoragePersistenceStatus({
        persisted: async () => {
          throw new Error('error');
        },
      }),
    ).toBe('error');
  });
});
