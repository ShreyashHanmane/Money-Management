import { formatTimeHHMM, type DayRange } from '../core/dates';
import { calculateTotals, formatPaise, type MoneyTotals } from '../core/money';
import type { EntryRecord } from '../data/db';
import { translate, type Language, type TranslationKey } from '../i18n/t';
import { formatDisplayDate } from '../ui/screens/homeHelpers';

// A4 portrait at ~150 DPI for crisp Devanagari shaping and compact file size.
// Canvas coordinates use fixed LTR layout ('left'/'right') for Marathi and English PDFs.
export const PDF_PAGE_WIDTH = 1240;
export const PDF_PAGE_HEIGHT = 1754;
export const PDF_FIRST_PAGE_ROWS = 21;
export const PDF_OTHER_PAGE_ROWS = 26;

const MARGIN_X = 64;
const CONTENT_WIDTH = PDF_PAGE_WIDTH - MARGIN_X * 2;
const ROW_HEIGHT = 56;
const HEADER_BAR_HEIGHT = 52;
const FOOTER_Y = PDF_PAGE_HEIGHT - 44;

const COL = {
  date: MARGIN_X,
  time: 212,
  type: 304,
  mode: 400,
  note: 520,
  noteMaxWidth: 424,
  amountRight: PDF_PAGE_WIDTH - MARGIN_X,
} as const;

const FALLBACK_COLORS = {
  ink: '#18181B',
  brass: '#D4D4D8',
  inGreen: '#0F7652',
  outRed: '#B91C1C',
  text: '#09090B',
  soft: '#52525B',
  divider: '#E4E4E7',
  surfaceAlt: '#F4F4F5',
  white: '#FFFFFF',
} as const;

interface PdfPalette {
  ink: string;
  brass: string;
  inGreen: string;
  outRed: string;
  text: string;
  soft: string;
  divider: string;
  surfaceAlt: string;
  white: string;
}

function readPdfPalette(): PdfPalette {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return FALLBACK_COLORS;
  }
  const styles = window.getComputedStyle(document.documentElement);
  const pick = (token: string, fallback: string) => styles.getPropertyValue(token).trim() || fallback;
  return {
    ink: pick('--color-brand', FALLBACK_COLORS.ink),
    brass: pick('--color-brand-accent', FALLBACK_COLORS.brass),
    inGreen: pick('--color-in', FALLBACK_COLORS.inGreen),
    outRed: pick('--color-out', FALLBACK_COLORS.outRed),
    text: pick('--color-text', FALLBACK_COLORS.text),
    soft: pick('--color-text-soft', FALLBACK_COLORS.soft),
    divider: pick('--color-divider', FALLBACK_COLORS.divider),
    surfaceAlt: pick('--color-bg', FALLBACK_COLORS.surfaceAlt),
    white: pick('--color-surface', FALLBACK_COLORS.white),
  };
}

export function buildReportPdfFileName(range: DayRange): string {
  if (range.startKey === range.endKey) {
    return `money-diary-report-${range.startKey}.pdf`;
  }
  return `money-diary-report-${range.startKey}-to-${range.endKey}.pdf`;
}

export function paginateReportEntries<T>(
  entries: readonly T[],
  firstPageCapacity: number = PDF_FIRST_PAGE_ROWS,
  otherPageCapacity: number = PDF_OTHER_PAGE_ROWS,
): T[][] {
  if (entries.length === 0) {
    return [[]];
  }

  const pages: T[][] = [];
  pages.push(entries.slice(0, firstPageCapacity));

  let offset = firstPageCapacity;
  while (offset < entries.length) {
    pages.push(entries.slice(offset, offset + otherPageCapacity));
    offset += otherPageCapacity;
  }

  return pages;
}

function wrapNoteLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return [];
  }

  const chars = Array.from(cleaned);
  const lines: string[] = [];
  let line = '';

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const candidate = line + ch;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
      continue;
    }

    if (lines.length + 1 >= maxLines) {
      let truncated = line;
      while (truncated.length > 0 && ctx.measureText(`${truncated}…`).width > maxWidth) {
        truncated = Array.from(truncated).slice(0, -1).join('');
      }
      lines.push(`${truncated}…`);
      return lines;
    }

    const lastSpace = line.lastIndexOf(' ');
    if (lastSpace > 0) {
      lines.push(line.slice(0, lastSpace));
      line = line.slice(lastSpace + 1) + ch;
    } else {
      lines.push(line);
      line = ch;
    }
  }

  if (line) {
    lines.push(line);
  }
  return lines;
}

function drawDoubleUnderline(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  width: number,
  y: number,
  color: string,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rightX - width, y);
  ctx.lineTo(rightX, y);
  ctx.moveTo(rightX - width, y + 5);
  ctx.lineTo(rightX, y + 5);
  ctx.stroke();
}

function drawSummaryBox(
  ctx: CanvasRenderingContext2D,
  y: number,
  totals: MoneyTotals,
  colors: PdfPalette,
  t: (key: TranslationKey) => string,
): number {
  const boxHeight = 204;
  ctx.fillStyle = colors.surfaceAlt;
  ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, boxHeight);
  ctx.strokeStyle = colors.divider;
  ctx.lineWidth = 2;
  ctx.strokeRect(MARGIN_X, y, CONTENT_WIDTH, boxHeight);

  const colMode = MARGIN_X + 24;
  const colIn = MARGIN_X + 460;
  const colOut = MARGIN_X + 760;
  const colBal = PDF_PAGE_WIDTH - MARGIN_X - 24;

  ctx.font = '600 22px "Mukta", sans-serif';
  ctx.fillStyle = colors.soft;
  ctx.textAlign = 'left';
  ctx.fillText(t('modeLabel'), colMode, y + 38);
  ctx.textAlign = 'right';
  ctx.fillText(t('inLabel'), colIn, y + 38);
  ctx.fillText(t('outLabel'), colOut, y + 38);
  ctx.fillText(t('balance'), colBal, y + 38);

  const rows: { label: string; inP: number; outP: number; balP: number; isTotal?: boolean }[] = [
    {
      label: t('cash'),
      inP: totals.cash.inPaise,
      outP: totals.cash.outPaise,
      balP: totals.cash.balancePaise,
    },
    {
      label: t('online'),
      inP: totals.online.inPaise,
      outP: totals.online.outPaise,
      balP: totals.online.balancePaise,
    },
    {
      label: t('totalLabel'),
      inP: totals.total.inPaise,
      outP: totals.total.outPaise,
      balP: totals.total.balancePaise,
      isTotal: true,
    },
  ];

  let rowY = y + 84;
  for (const row of rows) {
    ctx.strokeStyle = colors.divider;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X + 16, rowY - 30);
    ctx.lineTo(PDF_PAGE_WIDTH - MARGIN_X - 16, rowY - 30);
    ctx.stroke();

    ctx.font = `${row.isTotal ? '700' : '600'} 24px "Mukta", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillStyle = colors.text;
    ctx.fillText(row.label, colMode, rowY);

    ctx.textAlign = 'right';
    ctx.fillStyle = colors.inGreen;
    ctx.fillText(formatPaise(row.inP), colIn, rowY);
    ctx.fillStyle = colors.outRed;
    ctx.fillText(formatPaise(row.outP), colOut, rowY);
    ctx.fillStyle = row.balP < 0 ? colors.outRed : colors.text;
    const balText = formatPaise(row.balP);
    ctx.fillText(balText, colBal, rowY);

    if (row.isTotal) {
      const balWidth = ctx.measureText(balText).width;
      drawDoubleUnderline(ctx, colBal, balWidth, rowY + 8, colors.ink);
    }
    rowY += 48;
  }

  return y + boxHeight;
}

function renderReportPageCanvas(options: {
  pageEntries: readonly EntryRecord[];
  pageIndex: number;
  pageCount: number;
  totalCount: number;
  range: DayRange;
  totals: MoneyTotals;
  language: Language;
  colors: PdfPalette;
}): HTMLCanvasElement {
  const { pageEntries, pageIndex, pageCount, totalCount, range, totals, language, colors } = options;
  const t = (key: TranslationKey) => translate(language, key);

  const canvas = document.createElement('canvas');
  canvas.width = PDF_PAGE_WIDTH;
  canvas.height = PDF_PAGE_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  ctx.fillStyle = colors.white;
  ctx.fillRect(0, 0, PDF_PAGE_WIDTH, PDF_PAGE_HEIGHT);

  // Monochrome top accent bar
  ctx.fillStyle = colors.ink;
  ctx.fillRect(0, 0, PDF_PAGE_WIDTH, 18);
  ctx.fillStyle = colors.brass;
  ctx.fillRect(0, 18, PDF_PAGE_WIDTH, 5);

  const startLabel = formatDisplayDate(range.startKey, language);
  const endLabel = formatDisplayDate(range.endKey, language);
  const rangeLabel = range.startKey === range.endKey ? startLabel : `${startLabel} – ${endLabel}`;
  const countWord = totalCount === 1 ? t('entrySingular') : t('entries');

  let y = 72;

  if (pageIndex === 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = colors.ink;
    ctx.font = '700 40px "Mukta", sans-serif';
    ctx.fillText(`${t('appName')} · ${t('report')}`, MARGIN_X, y + 32);

    ctx.fillStyle = colors.soft;
    ctx.font = '600 22px "Mukta", sans-serif';
    ctx.fillText(`${rangeLabel} · ${totalCount} ${countWord}`, MARGIN_X, y + 70);

    y = drawSummaryBox(ctx, y + 100, totals, colors, t) + 32;
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = colors.ink;
    ctx.font = '700 28px "Mukta", sans-serif';
    ctx.fillText(`${t('appName')} · ${t('report')}`, MARGIN_X, y + 26);

    ctx.textAlign = 'right';
    ctx.fillStyle = colors.soft;
    ctx.font = '600 22px "Mukta", sans-serif';
    ctx.fillText(rangeLabel, PDF_PAGE_WIDTH - MARGIN_X, y + 26);

    y += 64 + 24;
  }

  // Table header
  ctx.fillStyle = colors.ink;
  ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, HEADER_BAR_HEIGHT);
  ctx.fillStyle = colors.white;
  ctx.font = '600 20px "Mukta", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(t('csvColDate'), COL.date + 8, y + 34);
  ctx.fillText(t('csvColTime'), COL.time, y + 34);
  ctx.fillText(t('csvColType'), COL.type, y + 34);
  ctx.fillText(t('csvColMode'), COL.mode, y + 34);
  ctx.fillText(t('csvColNote'), COL.note, y + 34);
  ctx.textAlign = 'right';
  ctx.fillText(t('csvColAmount'), COL.amountRight - 8, y + 34);

  y += HEADER_BAR_HEIGHT;

  for (let i = 0; i < pageEntries.length; i += 1) {
    const entry = pageEntries[i];
    if (i % 2 === 1) {
      ctx.fillStyle = colors.surfaceAlt;
      ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, ROW_HEIGHT);
    }

    ctx.strokeStyle = colors.divider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, y + ROW_HEIGHT);
    ctx.lineTo(PDF_PAGE_WIDTH - MARGIN_X, y + ROW_HEIGHT);
    ctx.stroke();

    const textY = y + 35;
    const isIn = entry.type === 'IN';
    ctx.font = '400 20px "Mukta", sans-serif';
    ctx.fillStyle = colors.text;
    ctx.textAlign = 'left';
    ctx.fillText(entry.dayKey, COL.date + 8, textY);
    ctx.fillText(formatTimeHHMM(entry.occurredAt), COL.time, textY);
    ctx.fillStyle = isIn ? colors.inGreen : colors.outRed;
    ctx.font = '600 20px "Mukta", sans-serif';
    ctx.fillText(isIn ? t('in') : t('out'), COL.type, textY);
    ctx.fillStyle = colors.text;
    ctx.font = '400 20px "Mukta", sans-serif';
    ctx.fillText(entry.mode === 'CASH' ? t('cash') : t('online'), COL.mode, textY);

    ctx.font = '400 18px "Mukta", sans-serif';
    const noteLines = wrapNoteLines(ctx, entry.note, COL.noteMaxWidth, 2);
    if (noteLines.length === 1) {
      ctx.fillText(noteLines[0], COL.note, textY);
    } else if (noteLines.length >= 2) {
      ctx.fillText(noteLines[0], COL.note, y + 23);
      ctx.fillText(noteLines[1], COL.note, y + 45);
    }

    ctx.font = '700 20px "Mukta", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = isIn ? colors.inGreen : colors.outRed;
    const signedPaise = isIn ? entry.amountPaise : -entry.amountPaise;
    ctx.fillText(formatPaise(signedPaise, { showPlus: true }), COL.amountRight - 8, textY);

    y += ROW_HEIGHT;
  }

  // Footer
  ctx.fillStyle = colors.soft;
  ctx.font = '400 18px "Mukta", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${t('pageLabel')} ${pageIndex + 1} / ${pageCount}`, PDF_PAGE_WIDTH - MARGIN_X, FOOTER_Y);

  return canvas;
}

export async function downloadReportPdf(
  entries: readonly EntryRecord[],
  range: DayRange,
  language: Language,
): Promise<{ ok: true; fileName: string; pageCount: number } | { ok: false; error: 'PDF_FAILED' }> {
  try {
    if (typeof document !== 'undefined' && 'fonts' in document) {
      await document.fonts.ready;
    }

    const { jsPDF } = await import('jspdf');
    const colors = readPdfPalette();
    const totals = calculateTotals(entries);
    const pages = paginateReportEntries(entries);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidthMm = pdf.internal.pageSize.getWidth();
    const pageHeightMm = pdf.internal.pageSize.getHeight();

    for (let i = 0; i < pages.length; i += 1) {
      if (i > 0) {
        pdf.addPage();
      }
      const canvas = renderReportPageCanvas({
        pageEntries: pages[i],
        pageIndex: i,
        pageCount: pages.length,
        totalCount: entries.length,
        range,
        totals,
        language,
        colors,
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.9);
      pdf.addImage(imgData, 'JPEG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
    }

    const fileName = buildReportPdfFileName(range);
    pdf.save(fileName);
    return { ok: true, fileName, pageCount: pages.length };
  } catch {
    return { ok: false, error: 'PDF_FAILED' };
  }
}
