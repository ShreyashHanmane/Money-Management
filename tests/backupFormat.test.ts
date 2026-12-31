import { describe, expect, it } from 'vitest';
import {
  BACKUP_APP_ID,
  BACKUP_FORMAT_VERSION,
  buildBackupFileName,
  computeDataChecksum,
  createPlainBackup,
  parseBackupEnvelope,
  verifyPlainBackup,
  type BackupData,
} from '../src/backup/format';
import { MAX_ENTRY_PAISE } from '../src/core/money';

const sampleTimestamp = new Date(2026, 11, 31, 19, 30, 0, 0).getTime();

const sampleData: BackupData = {
  entries: [
    {
      id: 'entry-1',
      type: 'IN',
      mode: 'CASH',
      amountPaise: 50000,
      note: 'दूध विक्री',
      occurredAt: sampleTimestamp,
      dayKey: '2026-12-31',
      createdAt: sampleTimestamp,
      updatedAt: sampleTimestamp,
    },
    {
      id: 'entry-2',
      type: 'OUT',
      mode: 'ONLINE',
      amountPaise: 15050,
      note: 'Tea',
      occurredAt: sampleTimestamp + 60_000,
      dayKey: '2026-12-31',
      createdAt: sampleTimestamp + 60_000,
      updatedAt: sampleTimestamp + 60_000,
    },
  ],
  settings: {
    language: 'mr',
    lastBackupAt: sampleTimestamp,
    memoryPaise: 2500,
  },
};

describe('backup file format and validation checks', () => {
  it('builds a valid .txt backup file name and passes round-trip verification', async () => {
    expect(buildBackupFileName(sampleTimestamp)).toBe('money-diary-backup-2026-12-31-1930.txt');

    const created = await createPlainBackup(sampleData, sampleTimestamp);
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(created.data.fileName).toBe('money-diary-backup-2026-12-31-1930.txt');
    expect(created.data.envelope.app).toBe(BACKUP_APP_ID);
    expect(created.data.envelope.formatVersion).toBe(BACKUP_FORMAT_VERSION);

    const verified = await verifyPlainBackup(created.data.content);
    expect(verified.ok).toBe(true);
    if (!verified.ok) return;
    expect(verified.data.data).toEqual(sampleData);
  });

  it('refuses damaged, truncated, empty, or checksum-tampered files', async () => {
    expect(await verifyPlainBackup('')).toEqual({ ok: false, error: 'BAD_FILE' });
    expect(await verifyPlainBackup('{not json')).toEqual({ ok: false, error: 'BAD_FILE' });
    expect(await verifyPlainBackup('[]')).toEqual({ ok: false, error: 'BAD_FILE' });

    const created = await createPlainBackup(sampleData, sampleTimestamp);
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    // Tamper with amount after checksum was generated
    const tamperedObj = JSON.parse(created.data.content) as {
      data: BackupData;
    };
    tamperedObj.data.entries[0].amountPaise = 99999;
    expect(await verifyPlainBackup(JSON.stringify(tamperedObj))).toEqual({
      ok: false,
      error: 'BAD_CHECKSUM',
    });
  });

  it('refuses wrong app name and newer formatVersion', async () => {
    const created = await createPlainBackup(sampleData, sampleTimestamp);
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const wrongApp = JSON.parse(created.data.content) as Record<string, unknown>;
    wrongApp.app = 'other-app';
    expect(await verifyPlainBackup(JSON.stringify(wrongApp))).toEqual({
      ok: false,
      error: 'WRONG_APP',
    });

    const newerVersion = JSON.parse(created.data.content) as Record<string, unknown>;
    newerVersion.formatVersion = BACKUP_FORMAT_VERSION + 1;
    expect(await verifyPlainBackup(JSON.stringify(newerVersion))).toEqual({
      ok: false,
      error: 'UPDATE_APP',
    });
  });

  it('refuses wrong amounts, duplicate IDs, bad dates, long notes, and bad settings', async () => {
    const badVariants: BackupData[] = [
      { ...sampleData, entries: [{ ...sampleData.entries[0], amountPaise: 0 }] },
      { ...sampleData, entries: [{ ...sampleData.entries[0], amountPaise: -500 }] },
      { ...sampleData, entries: [{ ...sampleData.entries[0], amountPaise: 10.5 }] },
      { ...sampleData, entries: [{ ...sampleData.entries[0], amountPaise: MAX_ENTRY_PAISE + 1 }] },
      {
        ...sampleData,
        entries: [
          sampleData.entries[0],
          { ...sampleData.entries[1], id: sampleData.entries[0].id },
        ],
      },
      { ...sampleData, entries: [{ ...sampleData.entries[0], dayKey: '2026-02-29' }] },
      { ...sampleData, entries: [{ ...sampleData.entries[0], note: 'x'.repeat(201) }] },
      { ...sampleData, settings: { ...sampleData.settings, memoryPaise: 12.34 } },
    ];

    for (const variant of badVariants) {
      const checksum = await computeDataChecksum(variant);
      const raw = JSON.stringify({
        app: BACKUP_APP_ID,
        formatVersion: BACKUP_FORMAT_VERSION,
        createdAt: '2026-12-31T19:30:00+05:30',
        encrypted: false,
        checksum,
        data: variant,
      });
      expect(await verifyPlainBackup(raw)).toEqual({ ok: false, error: 'INVALID_DATA' });
    }
  });

  it('parses encrypted envelopes cleanly and flags them as ENCRYPTED for plain verification', async () => {
    const rawEncrypted = JSON.stringify({
      app: BACKUP_APP_ID,
      formatVersion: BACKUP_FORMAT_VERSION,
      createdAt: '2026-12-31T19:30:00+05:30',
      encrypted: true,
      salt: 'c2FsdA==',
      iv: 'aXY=',
      iterations: 600_000,
      payload: 'cGF5bG9hZA==',
    });

    const parsed = parseBackupEnvelope(rawEncrypted);
    expect(parsed.ok).toBe(true);
    expect(await verifyPlainBackup(rawEncrypted)).toEqual({ ok: false, error: 'ENCRYPTED' });
  });
});
