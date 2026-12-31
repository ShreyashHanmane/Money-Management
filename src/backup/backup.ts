import { encryptBackupData } from './crypto';
import { createPlainBackup, type BackupData } from './format';
import { db as defaultDb, type MoneyDiaryDb } from '../data/db';
import { getAllEntries } from '../data/entries';
import { loadAppSettings, updateAppSettings } from '../data/settings';

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface ShareApiLike {
  canShare?: (data?: ShareData) => boolean;
  share?: (data?: ShareData) => Promise<void>;
}

export interface BuiltBackupFile {
  fileName: string;
  content: string;
  encrypted: boolean;
}

export type BackupActionError =
  | 'BUILD_FAILED'
  | 'SHARE_UNSUPPORTED'
  | 'CANCELLED'
  | 'SHARE_FAILED'
  | 'DOWNLOAD_FAILED';

export type BackupActionResult =
  | {
      ok: true;
      fileName: string;
      encrypted: boolean;
      lastBackupAt: number | null;
      dateSaveFailed: boolean;
    }
  | { ok: false; error: BackupActionError };

function getDefaultShareApi(): ShareApiLike | null {
  try {
    return typeof navigator === 'undefined' ? null : navigator;
  } catch {
    return null;
  }
}

export function shouldShowBackupReminder(
  lastBackupAt: number | null,
  now: number,
  entryCount: number,
): boolean {
  if (entryCount <= 0 || lastBackupAt === null) {
    return false;
  }
  return now - lastBackupAt > SEVEN_DAYS_MS;
}

export function canShareBackupFile(
  shareApi: ShareApiLike | null = getDefaultShareApi(),
): boolean {
  if (
    !shareApi ||
    typeof shareApi.share !== 'function' ||
    typeof shareApi.canShare !== 'function' ||
    typeof File === 'undefined'
  ) {
    return false;
  }

  try {
    const probe = new File([''], 'money-diary-backup.txt', { type: 'text/plain' });
    return shareApi.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function buildBackupFile(
  password: string,
  database: MoneyDiaryDb = defaultDb,
  now: number = Date.now(),
): Promise<{ ok: true; data: BuiltBackupFile } | { ok: false; error: 'BUILD_FAILED' }> {
  try {
    const [entriesResult, settingsResult] = await Promise.all([
      getAllEntries(database),
      loadAppSettings(database),
    ]);

    if (!entriesResult.ok || !settingsResult.ok) {
      return { ok: false, error: 'BUILD_FAILED' };
    }

    const payload: BackupData = {
      entries: entriesResult.data,
      settings: settingsResult.data,
    };

    if (password.length > 0) {
      const encrypted = await encryptBackupData(payload, password, now);
      if (!encrypted.ok) {
        return { ok: false, error: 'BUILD_FAILED' };
      }
      return {
        ok: true,
        data: {
          fileName: encrypted.data.fileName,
          content: encrypted.data.content,
          encrypted: true,
        },
      };
    }

    const plain = await createPlainBackup(payload, now);
    if (!plain.ok) {
      return { ok: false, error: 'BUILD_FAILED' };
    }
    return {
      ok: true,
      data: {
        fileName: plain.data.fileName,
        content: plain.data.content,
        encrypted: false,
      },
    };
  } catch {
    return { ok: false, error: 'BUILD_FAILED' };
  }
}

function defaultDownloadFile(file: BuiltBackupFile): boolean {
  try {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

function isAbortError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const name = (error as { name?: unknown }).name;
  return name === 'AbortError';
}

export interface RunBackupOptions {
  method: 'share' | 'download';
  password: string;
  database?: MoneyDiaryDb;
  shareApi?: ShareApiLike | null;
  downloader?: (file: BuiltBackupFile) => boolean;
  now?: number;
}

export async function runBackupAction({
  method,
  password,
  database = defaultDb,
  shareApi = getDefaultShareApi(),
  downloader = defaultDownloadFile,
  now = Date.now(),
}: RunBackupOptions): Promise<BackupActionResult> {
  const built = await buildBackupFile(password, database, now);
  if (!built.ok) {
    return { ok: false, error: 'BUILD_FAILED' };
  }

  if (method === 'share') {
    if (!canShareBackupFile(shareApi) || !shareApi?.share) {
      return { ok: false, error: 'SHARE_UNSUPPORTED' };
    }

    try {
      const shareFile = new File([built.data.content], built.data.fileName, {
        type: 'text/plain',
      });
      await shareApi.share({ files: [shareFile], title: built.data.fileName });
    } catch (error) {
      return { ok: false, error: isAbortError(error) ? 'CANCELLED' : 'SHARE_FAILED' };
    }
  } else {
    const started = downloader(built.data);
    if (!started) {
      return { ok: false, error: 'DOWNLOAD_FAILED' };
    }
  }

  const saved = await updateAppSettings({ lastBackupAt: now }, database);
  return {
    ok: true,
    fileName: built.data.fileName,
    encrypted: built.data.encrypted,
    lastBackupAt: saved.ok ? now : null,
    dateSaveFailed: !saved.ok,
  };
}
