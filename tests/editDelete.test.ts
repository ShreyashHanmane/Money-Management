import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { toDayKey } from '../src/core/dates';
import { MoneyDiaryDb } from '../src/data/db';
import {
  addEntry,
  deleteEntry,
  editEntry,
  getAllEntries,
  getEntryById,
} from '../src/data/entries';
import { buildHomeSummary } from '../src/ui/screens/homeHelpers';

describe('edit and delete flow with balances', () => {
  let database: MoneyDiaryDb;
  const now = new Date(2026, 11, 31, 10, 15).getTime();
  const todayKey = toDayKey(now);

  beforeEach(() => {
    database = new MoneyDiaryDb(`test-edit-delete-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await database.delete();
  });

  it('keeps the entry untouched on cancel, updates balances on edit, and clears on delete', async () => {
    const created = await addEntry(
      { type: 'IN', mode: 'CASH', amountPaise: 50000, note: 'Milk sale', occurredAt: now },
      database,
      now,
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    // Simulating Cancel on ConfirmDialog: no delete call is made
    const afterCancelRows = await getAllEntries(database);
    expect(afterCancelRows.ok).toBe(true);
    if (!afterCancelRows.ok) return;
    expect(afterCancelRows.data.length).toBe(1);
    expect(buildHomeSummary(afterCancelRows.data, todayKey).all.cash.balancePaise).toBe(50000);

    // Edit amount, payment mode, and note while keeping original id & createdAt
    const edited = await editEntry(
      created.data.id,
      { type: 'IN', mode: 'ONLINE', amountPaise: 75000, note: 'दूध विक्री', occurredAt: now },
      database,
      now + 1000,
    );
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    expect(edited.data.id).toBe(created.data.id);
    expect(edited.data.createdAt).toBe(created.data.createdAt);

    const afterEditRows = await getAllEntries(database);
    expect(afterEditRows.ok).toBe(true);
    if (!afterEditRows.ok) return;
    const afterEdit = buildHomeSummary(afterEditRows.data, todayKey);
    expect(afterEdit.all.cash.balancePaise).toBe(0);
    expect(afterEdit.all.online.balancePaise).toBe(75000);
    expect(afterEdit.today.total.balancePaise).toBe(75000);

    // Confirm Delete removes entry and updates balances back to empty state
    const deleted = await deleteEntry(created.data.id, database);
    expect(deleted).toEqual({ ok: true, data: true });

    const missing = await getEntryById(created.data.id, database);
    expect(missing).toEqual({ ok: true, data: null });

    const afterDeleteRows = await getAllEntries(database);
    expect(afterDeleteRows.ok).toBe(true);
    if (!afterDeleteRows.ok) return;
    const afterDelete = buildHomeSummary(afterDeleteRows.data, todayKey);
    expect(afterDelete.hasAnyEntries).toBe(false);
    expect(afterDelete.all.total.balancePaise).toBe(0);
    expect(afterDelete.today.total.balancePaise).toBe(0);
  });

  it('returns NOT_FOUND when editing or deleting a missing entry', async () => {
    expect(
      await editEntry(
        'missing-id',
        { type: 'OUT', mode: 'CASH', amountPaise: 1000, occurredAt: now },
        database,
      ),
    ).toEqual({ ok: false, error: 'NOT_FOUND' });

    expect(await deleteEntry('missing-id', database)).toEqual({
      ok: false,
      error: 'NOT_FOUND',
    });
  });
});
