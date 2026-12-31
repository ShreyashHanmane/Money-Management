import Dexie, { type EntityTable } from 'dexie';
import type { EntryType, PaymentMode } from '../core/money';
import type { Language } from '../i18n/t';

export const DB_NAME = 'money-diary';
export const SETTINGS_ROW_ID = 'app' as const;
export const SAFETY_COPY_ROW_ID = 'latest' as const;

export interface EntryRecord {
  id: string;
  type: EntryType;
  mode: PaymentMode;
  amountPaise: number;
  note: string;
  occurredAt: number;
  dayKey: string;
  createdAt: number;
  updatedAt: number;
}

export interface AppSettingsData {
  language: Language;
  lastBackupAt: number | null;
  memoryPaise: number;
}

export interface SettingsRecord extends AppSettingsData {
  id: typeof SETTINGS_ROW_ID;
}

export interface SafetyCopyRecord {
  id: typeof SAFETY_COPY_ROW_ID;
  savedAt: number;
  entries: EntryRecord[];
  settings: AppSettingsData;
}

export class MoneyDiaryDb extends Dexie {
  entries!: EntityTable<EntryRecord, 'id'>;
  settings!: EntityTable<SettingsRecord, 'id'>;
  safetyCopies!: EntityTable<SafetyCopyRecord, 'id'>;

  constructor(name: string = DB_NAME) {
    super(name);
    this.version(1).stores({
      entries: 'id, dayKey, occurredAt',
      settings: 'id',
      safetyCopies: 'id',
    });
  }
}

export const db = new MoneyDiaryDb();

export type DataErrorCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'STORAGE_FULL'
  | 'DB_ERROR';

export type DataResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: DataErrorCode };

export function classifyDbError(error: unknown): DataErrorCode {
  if (error instanceof Error) {
    const name = error.name.toLowerCase();
    const message = error.message.toLowerCase();
    if (name.includes('quota') || message.includes('quota')) {
      return 'STORAGE_FULL';
    }
  }
  return 'DB_ERROR';
}
