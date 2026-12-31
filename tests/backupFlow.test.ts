import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  canShareBackupFile,
  runBackupAction,
  SEVEN_DAYS_MS,
  shouldShowBackupReminder,
  type BuiltBackupFile,
} from '../src/backup/backup';
import { MoneyDiaryDb } from '../src/data/db';
import { addEntry } from '../src/data/entries';
import { loadAppSettings, updateAppSettings } from '../src/data/settings';

describe('backup flow, share cancel, and 7-day reminder', () => {
  let database: MoneyDiaryDb;
  const baseTime = new Date(2026, 11, 31, 19, 30, 0, 0).getTime();

  beforeEach(() => {
    database = new MoneyDiaryDb(`test-backup-flow-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await database.delete();
  });

  it('shows backup reminder only when entries exist and backup is more than 7 days old', () => {
    expect(shouldShowBackupReminder(null, baseTime, 0)).toBe(false);
    expect(shouldShowBackupReminder(null, baseTime, 3)).toBe(false);
    expect(shouldShowBackupReminder(baseTime - SEVEN_DAYS_MS, baseTime, 0)).toBe(false);
    expect(shouldShowBackupReminder(baseTime - SEVEN_DAYS_MS + 1000, baseTime, 2)).toBe(false);
    expect(shouldShowBackupReminder(baseTime - SEVEN_DAYS_MS, baseTime, 2)).toBe(false);
    expect(shouldShowBackupReminder(baseTime - SEVEN_DAYS_MS - 1, baseTime, 2)).toBe(true);
  });

  it('creates dated .txt file name and updates lastBackupAt on download success only', async () => {
    await addEntry(
      { type: 'IN', mode: 'CASH', amountPaise: 50000, note: 'Milk sale', occurredAt: baseTime },
      database,
      baseTime,
    );

    const downloaded: BuiltBackupFile[] = [];
    const okResult = await runBackupAction({
      method: 'download',
      password: '',
      database,
      now: baseTime,
      downloader: (file) => {
        downloaded.push(file);
        return true;
      },
    });

    expect(okResult.ok).toBe(true);
    if (!okResult.ok) return;
    expect(okResult.fileName).toBe('money-diary-backup-2026-12-31-1930.txt');
    expect(downloaded[0]?.fileName).toBe('money-diary-backup-2026-12-31-1930.txt');
    expect(okResult.lastBackupAt).toBe(baseTime);

    const settings = await loadAppSettings(database);
    expect(settings.ok && settings.data.lastBackupAt).toBe(baseTime);

    // Failed download must NOT change lastBackupAt
    const failTime = baseTime + 60_000;
    const failedResult = await runBackupAction({
      method: 'download',
      password: '',
      database,
      now: failTime,
      downloader: () => false,
    });
    expect(failedResult).toEqual({ ok: false, error: 'DOWNLOAD_FAILED' });

    const unchanged = await loadAppSettings(database);
    expect(unchanged.ok && unchanged.data.lastBackupAt).toBe(baseTime);
  });

  it('does not update lastBackupAt when user cancels sharing, and updates when share succeeds', async () => {
    await addEntry(
      { type: 'OUT', mode: 'ONLINE', amountPaise: 15000, note: 'Tea', occurredAt: baseTime },
      database,
      baseTime,
    );
    await updateAppSettings({ lastBackupAt: baseTime - SEVEN_DAYS_MS - 10_000 }, database);
    const oldBackupAt = baseTime - SEVEN_DAYS_MS - 10_000;

    const abortShare = vi.fn(async () => {
      const err = new Error('User cancelled');
      err.name = 'AbortError';
      throw err;
    });
    const fakeCanShare = vi.fn(() => true);

    expect(canShareBackupFile({ canShare: fakeCanShare, share: abortShare })).toBe(true);

    const cancelled = await runBackupAction({
      method: 'share',
      password: '',
      database,
      now: baseTime,
      shareApi: { canShare: fakeCanShare, share: abortShare },
    });
    expect(cancelled).toEqual({ ok: false, error: 'CANCELLED' });

    const afterCancel = await loadAppSettings(database);
    expect(afterCancel.ok && afterCancel.data.lastBackupAt).toBe(oldBackupAt);

    // Succeeding share updates lastBackupAt
    const okShare = vi.fn(async () => undefined);
    const succeeded = await runBackupAction({
      method: 'share',
      password: '',
      database,
      now: baseTime,
      shareApi: { canShare: fakeCanShare, share: okShare },
    });
    expect(succeeded.ok).toBe(true);
    expect(okShare).toHaveBeenCalledTimes(1);

    const afterShare = await loadAppSettings(database);
    expect(afterShare.ok && afterShare.data.lastBackupAt).toBe(baseTime);
  });

  it('never stores the backup password in settings when creating a locked backup', async () => {
    await addEntry(
      { type: 'IN', mode: 'CASH', amountPaise: 20000, note: 'Locked', occurredAt: baseTime },
      database,
      baseTime,
    );

    const files: BuiltBackupFile[] = [];
    const result = await runBackupAction({
      method: 'download',
      password: 'top-secret-password',
      database,
      now: baseTime,
      downloader: (file) => {
        files.push(file);
        return true;
      },
    });
    expect(result.ok && result.encrypted).toBe(true);
    expect(files[0]?.content).not.toContain('top-secret-password');
    expect(files[0]?.content).not.toContain('Locked');

    const settings = await loadAppSettings(database);
    expect(settings.ok).toBe(true);
    if (!settings.ok) return;
    expect(JSON.stringify(settings.data)).not.toContain('top-secret-password');
  }, 15_000);
});
