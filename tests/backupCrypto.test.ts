import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  decryptBackupEnvelope,
  encryptBackupData,
  PBKDF2_ITERATIONS,
  unlockBackupFile,
} from '../src/backup/crypto';
import { createPlainBackup, type BackupData } from '../src/backup/format';
import { MoneyDiaryDb } from '../src/data/db';
import { addEntry, getAllEntries } from '../src/data/entries';

const sampleTime = new Date(2026, 11, 31, 19, 30, 0, 0).getTime();

const sampleData: BackupData = {
  entries: [
    {
      id: 'enc-entry-1',
      type: 'IN',
      mode: 'CASH',
      amountPaise: 125050,
      note: 'Secret दूध विक्री',
      occurredAt: sampleTime,
      dayKey: '2026-12-31',
      createdAt: sampleTime,
      updatedAt: sampleTime,
    },
  ],
  settings: {
    language: 'mr',
    lastBackupAt: sampleTime,
    memoryPaise: 5000,
  },
};

describe('backup password lock (PBKDF2 + AES-GCM 256)', () => {
  let database: MoneyDiaryDb;

  beforeEach(() => {
    database = new MoneyDiaryDb(`test-crypto-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await database.delete();
  });

  it('encrypts with 600,000 PBKDF2 rounds, hides plaintext, opens with right password, and fails with wrong password', async () => {
    await addEntry(
      { type: 'OUT', mode: 'CASH', amountPaise: 10000, note: 'Existing row', occurredAt: sampleTime },
      database,
      sampleTime,
    );

    const encrypted = await encryptBackupData(sampleData, 'my-strong-pass', sampleTime);
    expect(encrypted.ok).toBe(true);
    if (!encrypted.ok) return;

    expect(encrypted.data.fileName).toBe('money-diary-backup-2026-12-31-1930.txt');
    expect(encrypted.data.envelope.encrypted).toBe(true);
    expect(encrypted.data.envelope.iterations).toBe(PBKDF2_ITERATIONS);
    expect(encrypted.data.envelope.iterations).toBe(600_000);
    expect('data' in encrypted.data.envelope).toBe(false);
    expect('checksum' in encrypted.data.envelope).toBe(false);
    expect(encrypted.data.content).not.toContain('Secret');
    expect(encrypted.data.content).not.toContain('125050');

    // Missing password prompts for password
    expect(await unlockBackupFile(encrypted.data.content)).toEqual({
      ok: false,
      error: 'PASSWORD_REQUIRED',
    });

    // Wrong password fails cleanly and leaves existing DB untouched
    expect(await unlockBackupFile(encrypted.data.content, 'wrong-pass')).toEqual({
      ok: false,
      error: 'WRONG_PASSWORD',
    });
    const unchanged = await getAllEntries(database);
    expect(unchanged.ok && unchanged.data.map((e) => e.note)).toEqual(['Existing row']);

    // Right password unlocks exact original data
    const unlocked = await unlockBackupFile(encrypted.data.content, 'my-strong-pass');
    expect(unlocked.ok).toBe(true);
    if (!unlocked.ok) return;
    expect(unlocked.data.encrypted).toBe(true);
    expect(unlocked.data.data).toEqual(sampleData);
  }, 15_000);

  it('rejects empty passwords and tampered encrypted payloads', async () => {
    expect(await encryptBackupData(sampleData, '', sampleTime)).toEqual({
      ok: false,
      error: 'EMPTY_PASSWORD',
    });

    // Use minimum allowed rounds here so tampering test runs fast
    const encrypted = await encryptBackupData(sampleData, 'pass123', sampleTime, 100_000);
    expect(encrypted.ok).toBe(true);
    if (!encrypted.ok) return;

    const tamperedBytes = encrypted.data.envelope.payload.split('');
    const mid = Math.floor(tamperedBytes.length / 2);
    tamperedBytes[mid] = tamperedBytes[mid] === 'A' ? 'B' : 'A';

    const tampered = {
      ...encrypted.data.envelope,
      payload: tamperedBytes.join(''),
    };
    expect(await decryptBackupEnvelope(tampered, 'pass123')).toEqual({
      ok: false,
      error: 'WRONG_PASSWORD',
    });
  }, 10_000);

  it('unlocks plain unencrypted backups without needing a password', async () => {
    const plain = await createPlainBackup(sampleData, sampleTime);
    expect(plain.ok).toBe(true);
    if (!plain.ok) return;

    const unlocked = await unlockBackupFile(plain.data.content);
    expect(unlocked.ok).toBe(true);
    if (!unlocked.ok) return;
    expect(unlocked.data.encrypted).toBe(false);
    expect(unlocked.data.data).toEqual(sampleData);
  });
});
