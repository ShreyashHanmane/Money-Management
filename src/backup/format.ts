import { formatBackupStamp, isValidDayKey, toDayKey } from '../core/dates';
import { isValidEntryPaise, isWholePaise } from '../core/money';
import type { AppSettingsData, EntryRecord } from '../data/db';
import { MAX_NOTE_LENGTH } from '../data/entries';
import { DEFAULT_LANGUAGE, isLanguage } from '../i18n/t';

export const BACKUP_APP_ID = 'money-diary';
export const BACKUP_FORMAT_VERSION = 1;
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024; // 50 MB safety cap
export const MIN_PBKDF2_ITERATIONS = 100_000;
export const MAX_PBKDF2_ITERATIONS = 2_000_000;

const SHA256_HEX_RE = /^[a-f0-9]{64}$/;
const MAX_ID_LENGTH = 100;

export interface BackupData {
  entries: EntryRecord[];
  settings: AppSettingsData;
}

export interface PlainBackupEnvelope {
  app: typeof BACKUP_APP_ID;
  formatVersion: number;
  createdAt: string;
  encrypted: false;
  checksum: string;
  data: BackupData;
}

export interface EncryptedBackupEnvelope {
  app: typeof BACKUP_APP_ID;
  formatVersion: number;
  createdAt: string;
  encrypted: true;
  salt: string;
  iv: string;
  iterations: number;
  payload: string;
}

export type BackupEnvelope = PlainBackupEnvelope | EncryptedBackupEnvelope;

export type BackupErrorCode =
  | 'FILE_TOO_LARGE'
  | 'BAD_FILE'
  | 'WRONG_APP'
  | 'UPDATE_APP'
  | 'BAD_CHECKSUM'
  | 'INVALID_DATA'
  | 'ENCRYPTED';

export type BackupResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: BackupErrorCode };

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function buildBackupFileName(input: Date | number = Date.now()): string {
  return `money-diary-backup-${formatBackupStamp(input)}.txt`;
}

export function formatLocalIsoTimestamp(input: Date | number = Date.now()): string {
  const date = input instanceof Date ? input : new Date(input);
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absOffset = Math.abs(offsetMinutes);
  const offsetHours = pad2(Math.floor(absOffset / 60));
  const offsetMins = pad2(absOffset % 60);

  return (
    `${toDayKey(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}` +
    `${sign}${offsetHours}:${offsetMins}`
  );
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((key) => obj[key] !== undefined)
    .sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(obj[key])}`).join(',')}}`;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

export async function computeDataChecksum(data: BackupData): Promise<string> {
  const encoded = new TextEncoder().encode(stableStringify(data));
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return bytesToHex(new Uint8Array(digest));
}

function validateEntry(raw: unknown): EntryRecord | null {
  if (!isRecord(raw)) {
    return null;
  }

  const { id, type, mode, amountPaise, note, occurredAt, dayKey, createdAt, updatedAt } = raw;

  if (typeof id !== 'string' || id.trim().length === 0 || id.length > MAX_ID_LENGTH) {
    return null;
  }
  if (type !== 'IN' && type !== 'OUT') {
    return null;
  }
  if (mode !== 'CASH' && mode !== 'ONLINE') {
    return null;
  }
  if (!isValidEntryPaise(amountPaise)) {
    return null;
  }
  if (typeof note !== 'string' || note.length > MAX_NOTE_LENGTH) {
    return null;
  }
  if (typeof occurredAt !== 'number' || !Number.isFinite(occurredAt) || occurredAt < 0) {
    return null;
  }
  if (typeof dayKey !== 'string' || !isValidDayKey(dayKey)) {
    return null;
  }
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt) || createdAt < 0) {
    return null;
  }
  if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt) || updatedAt < 0) {
    return null;
  }

  return { id, type, mode, amountPaise, note, occurredAt, dayKey, createdAt, updatedAt };
}

function validateSettings(raw: unknown): AppSettingsData | null {
  if (!isRecord(raw)) {
    return null;
  }

  const language = raw.language === undefined ? DEFAULT_LANGUAGE : raw.language;
  if (!isLanguage(language)) {
    return null;
  }

  const lastBackupAt = raw.lastBackupAt === undefined ? null : raw.lastBackupAt;
  if (
    lastBackupAt !== null &&
    (typeof lastBackupAt !== 'number' || !Number.isFinite(lastBackupAt) || lastBackupAt < 0)
  ) {
    return null;
  }

  const memoryPaise = raw.memoryPaise === undefined ? 0 : raw.memoryPaise;
  if (!isWholePaise(memoryPaise)) {
    return null;
  }

  return { language, lastBackupAt, memoryPaise };
}

export function validateBackupData(raw: unknown): BackupResult<BackupData> {
  if (!isRecord(raw) || !Array.isArray(raw.entries)) {
    return { ok: false, error: 'INVALID_DATA' };
  }

  const settings = validateSettings(raw.settings);
  if (!settings) {
    return { ok: false, error: 'INVALID_DATA' };
  }

  const entries: EntryRecord[] = [];
  const seenIds = new Set<string>();

  for (const item of raw.entries) {
    const validated = validateEntry(item);
    if (!validated || seenIds.has(validated.id)) {
      return { ok: false, error: 'INVALID_DATA' };
    }
    seenIds.add(validated.id);
    entries.push(validated);
  }

  return { ok: true, data: { entries, settings } };
}

/**
 * Step-by-step schema upgrades from older backup format versions.
 * Add case handlers here whenever BACKUP_FORMAT_VERSION increases.
 */
function upgradeEnvelopeToCurrent(
  raw: Record<string, unknown>,
  fromVersion: number,
): BackupResult<Record<string, unknown>> {
  let current = raw;
  let version = fromVersion;

  while (version < BACKUP_FORMAT_VERSION) {
    switch (version) {
      default:
        return { ok: false, error: 'BAD_FILE' };
    }
    version += 1;
    current = { ...current, formatVersion: version };
  }

  return { ok: true, data: current };
}

export function parseBackupEnvelope(rawText: string): BackupResult<BackupEnvelope> {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return { ok: false, error: 'BAD_FILE' };
  }

  const byteLength = new TextEncoder().encode(rawText).byteLength;
  if (byteLength > MAX_BACKUP_BYTES) {
    return { ok: false, error: 'FILE_TOO_LARGE' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'BAD_FILE' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'BAD_FILE' };
  }

  if (parsed.app !== BACKUP_APP_ID) {
    return { ok: false, error: 'WRONG_APP' };
  }

  const rawVersion = parsed.formatVersion;
  if (typeof rawVersion !== 'number' || !Number.isSafeInteger(rawVersion) || rawVersion < 1) {
    return { ok: false, error: 'BAD_FILE' };
  }

  if (rawVersion > BACKUP_FORMAT_VERSION) {
    return { ok: false, error: 'UPDATE_APP' };
  }

  const upgraded = upgradeEnvelopeToCurrent(parsed, rawVersion);
  if (!upgraded.ok) {
    return upgraded;
  }

  const env = upgraded.data;
  if (typeof env.createdAt !== 'string' || env.createdAt.trim().length === 0) {
    return { ok: false, error: 'BAD_FILE' };
  }

  if (env.encrypted === true) {
    const { salt, iv, iterations, payload } = env;
    if (
      typeof salt !== 'string' ||
      salt.length === 0 ||
      typeof iv !== 'string' ||
      iv.length === 0 ||
      typeof payload !== 'string' ||
      payload.length === 0 ||
      typeof iterations !== 'number' ||
      !Number.isSafeInteger(iterations) ||
      iterations < MIN_PBKDF2_ITERATIONS ||
      iterations > MAX_PBKDF2_ITERATIONS
    ) {
      return { ok: false, error: 'BAD_FILE' };
    }

    return {
      ok: true,
      data: {
        app: BACKUP_APP_ID,
        formatVersion: BACKUP_FORMAT_VERSION,
        createdAt: env.createdAt,
        encrypted: true,
        salt,
        iv,
        iterations,
        payload,
      },
    };
  }

  if (env.encrypted === false) {
    if (typeof env.checksum !== 'string' || !SHA256_HEX_RE.test(env.checksum)) {
      return { ok: false, error: 'BAD_FILE' };
    }

    const validatedData = validateBackupData(env.data);
    if (!validatedData.ok) {
      return validatedData;
    }

    return {
      ok: true,
      data: {
        app: BACKUP_APP_ID,
        formatVersion: BACKUP_FORMAT_VERSION,
        createdAt: env.createdAt,
        encrypted: false,
        checksum: env.checksum,
        data: validatedData.data,
      },
    };
  }

  return { ok: false, error: 'BAD_FILE' };
}

export async function createPlainBackup(
  data: BackupData,
  now: Date | number = Date.now(),
): Promise<BackupResult<{ fileName: string; content: string; envelope: PlainBackupEnvelope }>> {
  const validated = validateBackupData(data);
  if (!validated.ok) {
    return validated;
  }

  try {
    const checksum = await computeDataChecksum(validated.data);
    const envelope: PlainBackupEnvelope = {
      app: BACKUP_APP_ID,
      formatVersion: BACKUP_FORMAT_VERSION,
      createdAt: formatLocalIsoTimestamp(now),
      encrypted: false,
      checksum,
      data: validated.data,
    };

    return {
      ok: true,
      data: {
        fileName: buildBackupFileName(now),
        content: JSON.stringify(envelope, null, 2),
        envelope,
      },
    };
  } catch {
    return { ok: false, error: 'BAD_FILE' };
  }
}

export async function verifyPlainBackup(
  rawText: string,
): Promise<BackupResult<PlainBackupEnvelope>> {
  const parsed = parseBackupEnvelope(rawText);
  if (!parsed.ok) {
    return parsed;
  }

  if (parsed.data.encrypted) {
    return { ok: false, error: 'ENCRYPTED' };
  }

  try {
    const actualChecksum = await computeDataChecksum(parsed.data.data);
    if (actualChecksum !== parsed.data.checksum) {
      return { ok: false, error: 'BAD_CHECKSUM' };
    }
    return { ok: true, data: parsed.data };
  } catch {
    return { ok: false, error: 'BAD_CHECKSUM' };
  }
}
