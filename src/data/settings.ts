import { DEFAULT_LANGUAGE, isLanguage, type Language } from '../i18n/t';
import {
  classifyDbError,
  db as defaultDb,
  SETTINGS_ROW_ID,
  type AppSettingsData,
  type DataResult,
  type MoneyDiaryDb,
} from './db';

export const LANGUAGE_STORAGE_KEY = 'money-diary:language';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    return typeof globalThis !== 'undefined' && 'localStorage' in globalThis
      ? globalThis.localStorage
      : null;
  } catch {
    return null;
  }
}

export function getSavedLanguage(storage: StorageLike | null = getDefaultStorage()): Language {
  if (!storage) {
    return DEFAULT_LANGUAGE;
  }

  try {
    const saved = storage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(saved) ? saved : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export function saveLanguage(
  language: Language,
  storage: StorageLike | null = getDefaultStorage(),
): boolean {
  if (!storage) {
    return false;
  }

  try {
    storage.setItem(LANGUAGE_STORAGE_KEY, language);
    return true;
  } catch {
    return false;
  }
}

export function createDefaultSettings(language: Language = DEFAULT_LANGUAGE): AppSettingsData {
  return {
    language,
    lastBackupAt: null,
    memoryPaise: 0,
  };
}

export async function loadAppSettings(
  database: MoneyDiaryDb = defaultDb,
  storage: StorageLike | null = getDefaultStorage(),
): Promise<DataResult<AppSettingsData>> {
  try {
    const row = await database.settings.get(SETTINGS_ROW_ID);
    if (row) {
      return {
        ok: true,
        data: {
          language: isLanguage(row.language) ? row.language : DEFAULT_LANGUAGE,
          lastBackupAt: typeof row.lastBackupAt === 'number' ? row.lastBackupAt : null,
          memoryPaise: Number.isSafeInteger(row.memoryPaise) ? row.memoryPaise : 0,
        },
      };
    }

    const migrated = createDefaultSettings(getSavedLanguage(storage));
    await database.settings.put({ id: SETTINGS_ROW_ID, ...migrated });
    return { ok: true, data: migrated };
  } catch (error) {
    return { ok: false, error: classifyDbError(error) };
  }
}

export async function updateAppSettings(
  patch: Partial<AppSettingsData>,
  database: MoneyDiaryDb = defaultDb,
  storage: StorageLike | null = getDefaultStorage(),
): Promise<DataResult<AppSettingsData>> {
  try {
    const next = await database.transaction('rw', database.settings, async () => {
      const existing = await database.settings.get(SETTINGS_ROW_ID);
      const base: AppSettingsData = existing
        ? {
            language: isLanguage(existing.language) ? existing.language : DEFAULT_LANGUAGE,
            lastBackupAt: typeof existing.lastBackupAt === 'number' ? existing.lastBackupAt : null,
            memoryPaise: Number.isSafeInteger(existing.memoryPaise) ? existing.memoryPaise : 0,
          }
        : createDefaultSettings(getSavedLanguage(storage));

      const merged: AppSettingsData = {
        language: patch.language !== undefined && isLanguage(patch.language) ? patch.language : base.language,
        lastBackupAt: patch.lastBackupAt !== undefined ? patch.lastBackupAt : base.lastBackupAt,
        memoryPaise:
          patch.memoryPaise !== undefined && Number.isSafeInteger(patch.memoryPaise)
            ? patch.memoryPaise
            : base.memoryPaise,
      };

      await database.settings.put({ id: SETTINGS_ROW_ID, ...merged });
      return merged;
    });

    if (patch.language !== undefined && isLanguage(patch.language)) {
      saveLanguage(patch.language, storage);
    }
    return { ok: true, data: next };
  } catch (error) {
    return { ok: false, error: classifyDbError(error) };
  }
}
