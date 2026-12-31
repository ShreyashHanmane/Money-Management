import { describe, expect, it } from 'vitest';
import type { EntryRecord } from '../src/data/db';
import {
  buildReportCsv,
  buildReportCsvFileName,
  downloadReportCsv,
  escapeCsvCell,
  formatPaisePlain,
  sanitizeCsvNote,
  UTF8_BOM,
} from '../src/report/csv';

function makeEntry(
  id: string,
  note: string,
  amountPaise: number,
  type: 'IN' | 'OUT' = 'IN',
  mode: 'CASH' | 'ONLINE' = 'CASH',
): EntryRecord {
  const ts = new Date(2026, 11, 31, 10, 15).getTime();
  return { id, type, mode, amountPaise, note, occurredAt: ts, dayKey: '2026-12-31', createdAt: ts, updatedAt: ts };
}

describe('CSV report export', () => {
  it('starts with UTF-8 BOM and renders Marathi headers and notes for Excel', () => {
    const csv = buildReportCsv([makeEntry('1', 'दूध विक्री', 50050, 'IN', 'CASH')], 'mr');
    expect(csv.startsWith(UTF8_BOM)).toBe(true);

    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines[0]).toBe('तारीख,वेळ,प्रकार,पद्धत,रक्कम,टीप');
    expect(lines[1]).toBe('2026-12-31,10:15,जमा,रोख,500.50,दूध विक्री');
  });

  it('escapes commas, quotes, newlines and guards formula-injection notes', () => {
    expect(sanitizeCsvNote('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvNote('+1+2')).toBe("'+1+2");
    expect(sanitizeCsvNote('-10')).toBe("'-10");
    expect(sanitizeCsvNote('@cmd')).toBe("'@cmd");
    expect(sanitizeCsvNote(' =cmd')).toBe("' =cmd");
    expect(sanitizeCsvNote('milk sale')).toBe('milk sale');

    expect(escapeCsvCell('tea, snacks')).toBe('"tea, snacks"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell('line1\nline2')).toBe('"line1\nline2"');

    const csv = buildReportCsv(
      [
        makeEntry('1', '=1+1,"milk",tea', 12345, 'OUT', 'ONLINE'),
        makeEntry('2', 'normal note', 5, 'IN', 'CASH'),
      ],
      'en',
    );
    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines[0]).toBe('Date,Time,Type,Mode,Amount,Note');
    expect(lines[1]).toBe('2026-12-31,10:15,OUT,Online,123.45,"\'=1+1,""milk"",tea"');
    expect(lines[2]).toBe('2026-12-31,10:15,IN,Cash,0.05,normal note');
  });

  it('formats paise exactly without float errors and handles download errors safely', () => {
    expect(formatPaisePlain(0)).toBe('0.00');
    expect(formatPaisePlain(5)).toBe('0.05');
    expect(formatPaisePlain(12345650)).toBe('123456.50');
    expect(formatPaisePlain(99999999999)).toBe('999999999.99');

    expect(buildReportCsvFileName({ startKey: '2026-12-31', endKey: '2026-12-31' })).toBe(
      'money-diary-report-2026-12-31.csv',
    );
    expect(buildReportCsvFileName({ startKey: '2026-12-01', endKey: '2026-12-31' })).toBe(
      'money-diary-report-2026-12-01-to-2026-12-31.csv',
    );

    let capturedName = '';
    let capturedBody = '';
    const ok = downloadReportCsv(
      [makeEntry('1', 'Tea', 30000)],
      { startKey: '2026-12-31', endKey: '2026-12-31' },
      'en',
      (name, content) => {
        capturedName = name;
        capturedBody = content;
        return true;
      },
    );
    expect(ok).toEqual({ ok: true, fileName: 'money-diary-report-2026-12-31.csv' });
    expect(capturedName).toBe('money-diary-report-2026-12-31.csv');
    expect(capturedBody.startsWith(UTF8_BOM)).toBe(true);

    const fail = downloadReportCsv(
      [makeEntry('1', 'Tea', 30000)],
      { startKey: '2026-12-31', endKey: '2026-12-31' },
      'en',
      () => false,
    );
    expect(fail).toEqual({ ok: false, error: 'DOWNLOAD_FAILED' });
  });
});
