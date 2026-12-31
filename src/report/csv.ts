import { formatTimeHHMM, type DayRange } from '../core/dates';
import type { EntryRecord } from '../data/db';
import { translate, type Language } from '../i18n/t';

export const UTF8_BOM = '\uFEFF';
const FORMULA_PREFIX_RE = /^(?:[=+\-@\t\r]|\s+[=+\-@])/;
const NEEDS_QUOTES_RE = /[",\r\n]/;

export function sanitizeCsvNote(value: string): string {
  if (FORMULA_PREFIX_RE.test(value)) {
    return `'${value}`;
  }
  return value;
}

export function escapeCsvCell(value: string): string {
  if (NEEDS_QUOTES_RE.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function formatPaisePlain(amountPaise: number): string {
  const big = BigInt(amountPaise);
  const negative = big < 0n;
  const abs = negative ? -big : big;
  const rupees = abs / 100n;
  const paise = abs % 100n;
  const body = `${rupees.toString()}.${paise.toString().padStart(2, '0')}`;
  return negative ? `-${body}` : body;
}

export function buildReportCsvFileName(range: DayRange): string {
  if (range.startKey === range.endKey) {
    return `money-diary-report-${range.startKey}.csv`;
  }
  return `money-diary-report-${range.startKey}-to-${range.endKey}.csv`;
}

export function buildReportCsv(
  entries: readonly EntryRecord[],
  language: Language,
): string {
  const t = (key: Parameters<typeof translate>[1]) => translate(language, key);

  const header = [
    t('csvColDate'),
    t('csvColTime'),
    t('csvColType'),
    t('csvColMode'),
    t('csvColAmount'),
    t('csvColNote'),
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows = entries.map((entry) => {
    const typeText = entry.type === 'IN' ? t('in') : t('out');
    const modeText = entry.mode === 'CASH' ? t('cash') : t('online');
    const safeNote = sanitizeCsvNote(entry.note);

    return [
      entry.dayKey,
      formatTimeHHMM(entry.occurredAt),
      typeText,
      modeText,
      formatPaisePlain(entry.amountPaise),
      safeNote,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return `${UTF8_BOM}${[header, ...rows].join('\r\n')}\r\n`;
}

function defaultDownloadCsv(fileName: string, content: string): boolean {
  try {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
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

export function downloadReportCsv(
  entries: readonly EntryRecord[],
  range: DayRange,
  language: Language,
  downloader: (fileName: string, content: string) => boolean = defaultDownloadCsv,
): { ok: true; fileName: string } | { ok: false; error: 'DOWNLOAD_FAILED' } {
  try {
    const fileName = buildReportCsvFileName(range);
    const content = buildReportCsv(entries, language);
    const started = downloader(fileName, content);
    if (!started) {
      return { ok: false, error: 'DOWNLOAD_FAILED' };
    }
    return { ok: true, fileName };
  } catch {
    return { ok: false, error: 'DOWNLOAD_FAILED' };
  }
}
