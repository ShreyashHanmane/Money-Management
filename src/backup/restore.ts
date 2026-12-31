import { calculateTotals } from '../core/money';
import {
  classifyDbError,
  db as defaultDb,
  SAFETY_COPY_ROW_ID,
  SETTINGS_ROW_ID,
  type AppSettingsData,
  type DataErrorCode,
  type MoneyDiaryDb,
  type SafetyCopyRecord,
} from '../data/db';
import {
  createDefaultSettings,
  saveLanguage,
  type StorageLike,
} from '../data/settings';
import { DEFAULT_LANGUAGE, isLanguage } from '../i18n/t';
import { unlockBackupFile, type CryptoErrorCode, type UnlockedBackup } from './crypto';
import { validateBackupData, type BackupData } from './format';

export interface BackupPreview {
  entryCount: number;
  dateRange: { startKey: string; endKey: string } | null;
  cashBalancePaise: number;
  onlineBalancePaise: number;
  totalBalancePaise: number;
  encrypted: boolean;
  createdAt: string;
}

export interface PreparedRestore {
  unlocked: UnlockedBackup;
  preview: BackupPreview;
}

export interface MergeSummary {
  addedCount: number;
  skippedCount: number;
}

export type RestoreErrorCode = CryptoErrorCode | DataErrorCode;

export type RestoreResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: RestoreErrorCode };

export function buildBackupPreview(unlocked: UnlockedBackup): BackupPreview {
  const { entries } = unlocked.data;
  const totals = calculateTotals(entries);

  let dateRange: { startKey: string; endKey: string } | null = null;
  if (entries.length > 0) {
    let startKey = entries[0].dayKey;
    let endKey = entries[0].dayKey;
    for (let i = 1; i < entries.length; i += 1) {
      const key = entries[i].dayKey;
      if (key < startKey) startKey = key;
      if (key > endKey) endKey = key;
    }
    dateRange = { startKey, endKey };
  }

  return {
    entryCount: entries.length,
    dateRange,
    cashBalancePaise: totals.cash.balancePaise,
    onlineBalancePaise: totals.online.balancePaise,
    totalBalancePaise: totals.total.balancePaise,
    encrypted: unlocked.encrypted,
    createdAt: unlocked.createdAt,
  };
}

export async function prepareRestoreFile(
  rawText: string,
  password?: string,
): Promise<RestoreResult<PreparedRestore>> {
  const unlocked = await unlockBackupFile(rawText, password);
  if (!unlocked.ok) {
    return unlocked;
  }

  return {
    ok: true,
    data: {
      unlocked: unlocked.data,
      preview: buildBackupPreview(unlocked.data),
    },
  };
}

export async function mergeBackupData(
  backupData: BackupData,
  database: MoneyDiaryDb = defaultDb,
): Promise<RestoreResult<MergeSummary>> {
  const validated = validateBackupData(backupData);
  if (!validated.ok) {
    return validated;
  }

  try {
    const summary = await database.transaction('rw', database.entries, async () => {
      const existingKeys = await database.entries.toCollection().primaryKeys();
      const existingIds = new Set<string>(existingKeys);

      const toAdd = validated.data.entries.filter((entry) => !existingIds.has(entry.id));
      const skippedCount = validated.data.entries.length - toAdd.length;

      if (toAdd.length > 0) {
        await database.entries.bulkAdd(toAdd);
      }

      return { addedCount: toAdd.length, skippedCount };
    });

    return { ok: true, data: summary };
  } catch (error) {
    return { ok: false, error: classifyDbError(error) };
  }
}

export interface ReplaceSummary {
  replacedCount: number;
  safetyCopySavedAt: number;
  settings: AppSettingsData;
}

export interface ReplaceOptions {
  database?: MoneyDiaryDb;
  storage?: StorageLike | null;
  now?: number;
  /** Optional fault-injection hook for verifying atomic transaction rollback in tests. */
  beforeWriteEntries?: () => Promise<void> | void;
}

function normalizeExistingSettings(row: AppSettingsData | undefined): AppSettingsData {
  if (!row) {
    return createDefaultSettings(DEFAULT_LANGUAGE);
  }
  return {
    language: isLanguage(row.language) ? row.language : DEFAULT_LANGUAGE,
    lastBackupAt: typeof row.lastBackupAt === 'number' ? row.lastBackupAt : null,
    memoryPaise: Number.isSafeInteger(row.memoryPaise) ? row.memoryPaise : 0,
  };
}

export async function replaceAllWithSafetyCopy(
  backupData: BackupData,
  options: ReplaceOptions = {},
): Promise<RestoreResult<ReplaceSummary>> {
  const {
    database = defaultDb,
    storage,
    now = Date.now(),
    beforeWriteEntries,
  } = options;

  const validated = validateBackupData(backupData);
  if (!validated.ok) {
    return validated;
  }

  try {
    await database.transaction(
      'rw',
      [database.entries, database.settings, database.safetyCopies],
      async () => {
        const [existingEntries, existingSettingsRow] = await Promise.all([
          database.entries.toArray(),
          database.settings.get(SETTINGS_ROW_ID),
        ]);

        const safetyCopy: SafetyCopyRecord = {
          id: SAFETY_COPY_ROW_ID,
          savedAt: now,
          entries: existingEntries,
          settings: normalizeExistingSettings(existingSettingsRow),
        };

        await database.safetyCopies.put(safetyCopy);
        await database.entries.clear();

        if (beforeWriteEntries) {
          await beforeWriteEntries();
        }

        if (validated.data.entries.length > 0) {
          await database.entries.bulkAdd(validated.data.entries);
        }

        await database.settings.put({
          id: SETTINGS_ROW_ID,
          ...validated.data.settings,
        });
      },
    );

    if (storage !== undefined) {
      saveLanguage(validated.data.settings.language, storage);
    } else {
      saveLanguage(validated.data.settings.language);
    }

    return {
      ok: true,
      data: {
        replacedCount: validated.data.entries.length,
        safetyCopySavedAt: now,
        settings: validated.data.settings,
      },
    };
  } catch (error) {
    return { ok: false, error: classifyDbError(error) };
  }
}

export interface RestoreSafetySummary {
  restoredCount: number;
  settings: AppSettingsData;
}

export async function restoreSafetyCopy(
  database: MoneyDiaryDb = defaultDb,
  storage?: StorageLike | null,
): Promise<RestoreResult<RestoreSafetySummary>> {
  try {
    const result = await database.transaction(
      'rw',
      [database.entries, database.settings, database.safetyCopies],
      async () => {
        const safety = await database.safetyCopies.get(SAFETY_COPY_ROW_ID);
        if (!safety) {
          return { ok: false as const, error: 'NOT_FOUND' as const };
        }

        const validated = validateBackupData({
          entries: safety.entries,
          settings: safety.settings,
        });
        if (!validated.ok) {
          return validated;
        }

        await database.entries.clear();
        if (validated.data.entries.length > 0) {
          await database.entries.bulkAdd(validated.data.entries);
        }
        await database.settings.put({
          id: SETTINGS_ROW_ID,
          ...validated.data.settings,
        });
        await database.safetyCopies.delete(SAFETY_COPY_ROW_ID);

        return {
          ok: true as const,
          data: {
            restoredCount: validated.data.entries.length,
            settings: validated.data.settings,
          },
        };
      },
    );

    if (result.ok) {
      if (storage !== undefined) {
        saveLanguage(result.data.settings.language, storage);
      } else {
        saveLanguage(result.data.settings.language);
      }
    }

    return result;
  } catch (error) {
    return { ok: false, error: classifyDbError(error) };
  }
}
