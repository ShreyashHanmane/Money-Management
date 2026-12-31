import { describe, expect, it } from 'vitest';
import {
  buildReportPdfFileName,
  paginateReportEntries,
  PDF_FIRST_PAGE_ROWS,
  PDF_OTHER_PAGE_ROWS,
} from '../src/report/pdf';

describe('PDF report pagination and filenames', () => {
  it('splits 100 entries cleanly into ordered pages with no lost or duplicate rows', () => {
    const items = Array.from({ length: 100 }, (_, i) => i + 1);
    const pages = paginateReportEntries(items);

    expect(pages.length).toBe(5);
    expect(pages.map((p) => p.length)).toEqual([
      PDF_FIRST_PAGE_ROWS,
      PDF_OTHER_PAGE_ROWS,
      PDF_OTHER_PAGE_ROWS,
      PDF_OTHER_PAGE_ROWS,
      1,
    ]);
    expect(pages.flat()).toEqual(items);
  });

  it('handles 0 entries, exact first-page count, and multi-page boundaries', () => {
    expect(paginateReportEntries([])).toEqual([[]]);

    const exactFirst = Array.from({ length: PDF_FIRST_PAGE_ROWS }, (_, i) => i);
    expect(paginateReportEntries(exactFirst).length).toBe(1);

    const plusOne = Array.from({ length: PDF_FIRST_PAGE_ROWS + 1 }, (_, i) => i);
    const split = paginateReportEntries(plusOne);
    expect(split.map((p) => p.length)).toEqual([PDF_FIRST_PAGE_ROWS, 1]);
  });

  it('builds single-day and range PDF filenames', () => {
    expect(buildReportPdfFileName({ startKey: '2026-12-31', endKey: '2026-12-31' })).toBe(
      'money-diary-report-2026-12-31.pdf',
    );
    expect(buildReportPdfFileName({ startKey: '2026-12-01', endKey: '2026-12-31' })).toBe(
      'money-diary-report-2026-12-01-to-2026-12-31.pdf',
    );
  });
});
