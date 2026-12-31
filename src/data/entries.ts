import { isValidDayKey, toDayKey, type DayRange } from '../core/dates';
import {
  calculateDayTotals,
  calculateTotals,
  isValidEntryPaise,
  type EntryType,
  type MoneyTotals,
  type PaymentMode,
} from '../core/money';
import {
  classifyDbError,
  db as defaultDb,
  type DataResult,
  type EntryRecord,
  type MoneyDiaryDb,
} from './db';

export const MAX_NOTE_LENGTH = 200;

export interface EntryInput {
  type: EntryType;
  mode: PaymentMode;
  amountPaise: number;
  note?: string;
  occurredAt: number;
}

export interface BalancesSnapshot {
  all: MoneyTotals;
  today: MoneyTotals;
}

function isValidEntryType(value: unknown): value is EntryType {
  return value === 'IN' || value === 'OUT';
}

function isValidPaymentMode(value: unknown): value is PaymentMode {
  return value === 'CASH' || value === 'ONLINE';
}

function normalizeInput(
  input: EntryInput,
): { valid: true; type: EntryType; mode: PaymentMode; amountPaise: number; note: string; occurredAt: number; dayKey: string } | { valid: false } {
  if (!isValidEntryType(input.type) || !isValidPaymentMode(input.mode)) {
    return { valid: false };
  }
  if (!isValidEntryPaise(input.amountPaise)) {
    return { valid: false };
  }
  if (typeof input.occurredAt !== 'number' || !Number.isFinite(input.occurredAt)) {
    return { valid: false };
  }
  const rawNote = input.note ?? '';
  if (typeof rawNote !== 'string') {
    return { valid: false };
  }
  const note = rawNote.trim();
  if (note.length > MAX_NOTE_LENGTH) {
    return { valid: false };
  }

  return {
    valid: true,
    type: input.type,
    mode: input.mode,
    amountPaise: input.amountPaise,
    note,
    occurredAt: input.occurredAt,
    dayKey: toDayKey(input.occurredAt),
  };
}

function sortNewestFirst(entries: EntryRecord[]): EntryRecord[] {
  return entries.sort(
    (a, b) =>
      b.occurredAt - a.occurredAt ||
      b.createdAt - a.createdAt ||
      a.id.localeCompare(b.id),
  );
}

export async function addEntry(
  input: EntryInput,
  database: MoneyDiaryDb = defaultDb,
  now: number = Date.now(),
): Promise<DataResult<EntryRecord>> {
  const checked = normalizeInput(input);
  if (!checked.valid) {
    return { ok: false, error: 'INVALID_INPUT' };
  }

  try {
    const record: EntryRecord = {
      id: crypto.randomUUID(),
      type: checked.type,
      mode: checked.mode,
      amountPaise: checked.amountPaise,
      note: checked.note,
      occurredAt: checked.occurredAt,
      dayKey: checked.dayKey,
      createdAt: now,
      updatedAt: now,
    };
    await database.entries.add(record);
    return { ok: true, data: record };
  } catch (error) {
    return { ok: false, error: classifyDbError(error) };
  }
}

export async function editEntry(
  id: string,
  input: EntryInput,
  database: MoneyDiaryDb = defaultDb,
  now: number = Date.now(),
): Promise<DataResult<EntryRecord>> {
  if (!id) {
    return { ok: false, error: 'INVALID_INPUT' };
  }
  const checked = normalizeInput(input);
  if (!checked.valid) {
    return { ok: false, error: 'INVALID_INPUT' };
  }

  try {
    const updated = await database.transaction('rw', database.entries, async () => {
      const existing = await database.entries.get(id);
      if (!existing) {
        return null;
      }
      const next: EntryRecord = {
        id: existing.id,
        type: checked.type,
        mode: checked.mode,
        amountPaise: checked.amountPaise,
        note: checked.note,
        occurredAt: checked.occurredAt,
        dayKey: checked.dayKey,
        createdAt: existing.createdAt,
        updatedAt: Math.max(now, existing.updatedAt),
      };
      await database.entries.put(next);
      return next;
    });

    if (!updated) {
      return { ok: false, error: 'NOT_FOUND' };
    }
    return { ok: true, data: updated };
  } catch (error) {
    return { ok: false, error: classifyDbError(error) };
  }
}

export async function deleteEntry(
  id: string,
  database: MoneyDiaryDb = defaultDb,
): Promise<DataResult<true>> {
  if (!id) {
    return { ok: false, error: 'INVALID_INPUT' };
  }

  try {
    const deleted = await database.transaction('rw', database.entries, async () => {
      const existing = await database.entries.get(id);
      if (!existing) {
        return false;
      }
      await database.entries.delete(id);
      return true;
    });

    if (!deleted) {
      return { ok: false, error: 'NOT_FOUND' };
    }
    return { ok: true, data: true };
  } catch (error) {
    return { ok: false, error: classifyDbError(error) };
  }
}

export async function getEntryById(
  id: string,
  database: MoneyDiaryDb = defaultDb,
): Promise<DataResult<EntryRecord | null>> {
  try {
    const entry = await database.entries.get(id);
    return { ok: true, data: entry ?? null };
  } catch (error) {
    return { ok: false, error: classifyDbError(error) };
  }
}

export async function getAllEntries(
  database: MoneyDiaryDb = defaultDb,
): Promise<DataResult<EntryRecord[]>> {
  try {
    const entries = await database.entries.toArray();
    return { ok: true, data: sortNewestFirst(entries) };
  } catch (error) {
    return { ok: false, error: classifyDbError(error) };
  }
}

export async function getEntriesByDay(
  dayKey: string,
  database: MoneyDiaryDb = defaultDb,
): Promise<DataResult<EntryRecord[]>> {
  if (!isValidDayKey(dayKey)) {
    return { ok: false, error: 'INVALID_INPUT' };
  }

  try {
    const entries = await database.entries.where('dayKey').equals(dayKey).toArray();
    return { ok: true, data: sortNewestFirst(entries) };
  } catch (error) {
    return { ok: false, error: classifyDbError(error) };
  }
}

export async function getEntriesInRange(
  range: DayRange,
  database: MoneyDiaryDb = defaultDb,
): Promise<DataResult<EntryRecord[]>> {
  if (!isValidDayKey(range.startKey) || !isValidDayKey(range.endKey) || range.startKey > range.endKey) {
    return { ok: false, error: 'INVALID_INPUT' };
  }

  try {
    const entries = await database.entries
      .where('dayKey')
      .between(range.startKey, range.endKey, true, true)
      .toArray();
    return { ok: true, data: sortNewestFirst(entries) };
  } catch (error) {
    return { ok: false, error: classifyDbError(error) };
  }
}

export async function getBalancesSnapshot(
  todayKey: string,
  database: MoneyDiaryDb = defaultDb,
): Promise<DataResult<BalancesSnapshot>> {
  if (!isValidDayKey(todayKey)) {
    return { ok: false, error: 'INVALID_INPUT' };
  }

  try {
    const entries = await database.entries.toArray();
    return {
      ok: true,
      data: {
        all: calculateTotals(entries),
        today: calculateDayTotals(entries, todayKey),
      },
    };
  } catch (error) {
    return { ok: false, error: classifyDbError(error) };
  }
}
