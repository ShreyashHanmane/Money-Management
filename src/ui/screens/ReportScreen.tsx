import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getCustomRange,
  getMonthRange,
  toDayKey,
  type DateFilter,
} from '../../core/dates';
import { formatPaise } from '../../core/money';
import { db, type EntryRecord } from '../../data/db';
import { translate, type Language, type TranslationKey } from '../../i18n/t';
import { downloadReportCsv } from '../../report/csv';
import { downloadReportPdf } from '../../report/pdf';
import { BigButton } from '../components/BigButton';
import { EmptyState } from '../components/EmptyState';
import { EntryRow } from '../components/EntryRow';
import { Icon } from '../components/Icon';
import { Toast } from '../components/Toast';
import { TopBar } from '../components/TopBar';
import { formatDisplayDate } from './homeHelpers';
import { buildReportData } from './reportHelpers';

export interface ReportScreenProps {
  language: Language;
  onBack: () => void;
  onSelectEntry: (entry: EntryRecord) => void;
}

const FILTERS: readonly { id: DateFilter; labelKey: TranslationKey }[] = [
  { id: 'today', labelKey: 'today' },
  { id: 'week', labelKey: 'week' },
  { id: 'month', labelKey: 'month' },
  { id: 'custom', labelKey: 'custom' },
];

export function ReportScreen({
  language,
  onBack,
  onSelectEntry,
}: ReportScreenProps) {
  const t = (key: TranslationKey) => translate(language, key);

  const initialNow = useMemo(() => Date.now(), []);
  const defaultMonth = useMemo(() => getMonthRange(initialNow), [initialNow]);

  const [filter, setFilter] = useState<DateFilter>('today');
  const [startInput, setStartInput] = useState(defaultMonth.startKey);
  const [endInput, setEndInput] = useState(toDayKey(initialNow));
  const [exportError, setExportError] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  function showToast(message: string) {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(message);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }

  function handleDownloadCsv() {
    if (pdfBusy || !report.range || report.entries.length === 0) {
      return;
    }
    setExportError(null);
    const result = downloadReportCsv(report.entries, report.range, language);
    if (!result.ok) {
      setExportError(t('csvError'));
      return;
    }
    showToast(t('csvDownloaded'));
  }

  async function handleDownloadPdf() {
    if (pdfBusy || !report.range || report.entries.length === 0) {
      return;
    }
    setPdfBusy(true);
    setExportError(null);
    const result = await downloadReportPdf(report.entries, report.range, language);
    setPdfBusy(false);

    if (!result.ok) {
      setExportError(t('pdfError'));
      return;
    }
    showToast(t('pdfDownloaded'));
  }

  const queryState = useLiveQuery(
    async () => {
      try {
        const list = await db.entries.toArray();
        return { loading: false, error: false, entries: list };
      } catch {
        return { loading: false, error: true, entries: [] as EntryRecord[] };
      }
    },
    [],
    { loading: true, error: false, entries: [] as EntryRecord[] },
  );

  const customRange = useMemo(
    () => getCustomRange(startInput, endInput) ?? undefined,
    [startInput, endInput],
  );
  const customInvalid = filter === 'custom' && !customRange;

  const report = useMemo(
    () => buildReportData(queryState.entries, filter, Date.now(), customRange),
    [queryState.entries, filter, customRange],
  );

  const rangeLabel = (() => {
    if (!report.range) {
      return '';
    }
    const start = formatDisplayDate(report.range.startKey, language);
    const end = formatDisplayDate(report.range.endKey, language);
    return report.range.startKey === report.range.endKey ? start : `${start} – ${end}`;
  })();

  const entryCount = report.entries.length;
  const countWord = entryCount === 1 ? t('entrySingular') : t('entries');

  return (
    <div className="home-screen">
      <TopBar
        title={t('report')}
        variant="brand"
        showBack
        backLabel={t('back')}
        onBack={onBack}
      />

      <main className="report-body">
        <div className="report-filters" role="group" aria-label={t('report')}>
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`report-filter-btn ${active ? 'report-filter-btn-active' : ''}`}
                aria-pressed={active}
                onClick={() => setFilter(item.id)}
              >
                {active && <Icon name="check" size={20} />}
                <span>{t(item.labelKey)}</span>
              </button>
            );
          })}
        </div>

        {filter === 'custom' && (
          <div className="report-custom-dates">
            <label className="report-date-field">
              <span className="sheet-label">{t('fromDate')}</span>
              <input
                type="date"
                className="entry-input amount-num"
                value={startInput}
                onChange={(event) => setStartInput(event.target.value)}
                onFocus={(event) => {
                  event.currentTarget.scrollIntoView({ block: 'nearest' });
                }}
              />
            </label>
            <label className="report-date-field">
              <span className="sheet-label">{t('toDate')}</span>
              <input
                type="date"
                className="entry-input amount-num"
                value={endInput}
                onChange={(event) => setEndInput(event.target.value)}
                onFocus={(event) => {
                  event.currentTarget.scrollIntoView({ block: 'nearest' });
                }}
              />
            </label>
          </div>
        )}

        {customInvalid && (
          <p className="home-error" role="alert">
            <Icon name="warning" size={20} />
            <span>{t('invalidDateRange')}</span>
          </p>
        )}

        {queryState.error && (
          <p className="home-error" role="alert">
            <Icon name="warning" size={20} />
            <span>{t('readError')}</span>
          </p>
        )}

        {!customInvalid && queryState.loading && (
          <div className="empty-state">
            <p className="empty-state-text" role="status" aria-live="polite">
              {t('loading')}
            </p>
          </div>
        )}

        {!customInvalid && !queryState.loading && !queryState.error && (
          <>
            <p className="report-meta amount-num">
              <span>{rangeLabel}</span>
              <span aria-hidden="true">·</span>
              <span>
                {entryCount} {countWord}
              </span>
            </p>

            <section className="report-table-card" aria-label={t('balance')}>
              <div className="report-table-scroll">
                <table className="report-table">
                  <thead>
                    <tr>
                      <th scope="col" className="report-col-start">
                        {t('modeLabel')}
                      </th>
                      <th scope="col" className="report-col-end">
                        {t('inLabel')}
                      </th>
                      <th scope="col" className="report-col-end">
                        {t('outLabel')}
                      </th>
                      <th scope="col" className="report-col-end">
                        {t('balance')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row" className="report-col-start">
                        {t('cash')}
                      </th>
                      <td className="report-col-end amount-num amount-in">
                        {formatPaise(report.totals.cash.inPaise)}
                      </td>
                      <td className="report-col-end amount-num amount-out">
                        {formatPaise(report.totals.cash.outPaise)}
                      </td>
                      <td
                        className={`report-col-end amount-num ${report.totals.cash.balancePaise < 0 ? 'amount-negative' : ''}`}
                      >
                        {formatPaise(report.totals.cash.balancePaise)}
                      </td>
                    </tr>
                    <tr>
                      <th scope="row" className="report-col-start">
                        {t('online')}
                      </th>
                      <td className="report-col-end amount-num amount-in">
                        {formatPaise(report.totals.online.inPaise)}
                      </td>
                      <td className="report-col-end amount-num amount-out">
                        {formatPaise(report.totals.online.outPaise)}
                      </td>
                      <td
                        className={`report-col-end amount-num ${report.totals.online.balancePaise < 0 ? 'amount-negative' : ''}`}
                      >
                        {formatPaise(report.totals.online.balancePaise)}
                      </td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr className="report-total-row">
                      <th scope="row" className="report-col-start">
                        {t('totalLabel')}
                      </th>
                      <td className="report-col-end amount-num amount-in">
                        {formatPaise(report.totals.total.inPaise)}
                      </td>
                      <td className="report-col-end amount-num amount-out">
                        {formatPaise(report.totals.total.outPaise)}
                      </td>
                      <td
                        className={`report-col-end amount-num ${report.totals.total.balancePaise < 0 ? 'amount-negative' : ''}`}
                      >
                        <span className="double-rule">
                          {formatPaise(report.totals.total.balancePaise)}
                        </span>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            <div className="report-export-group">
              <div className="report-export-row">
                <BigButton
                  variant="brand"
                  disabled={pdfBusy || report.entries.length === 0}
                  busy={pdfBusy}
                  onClick={() => {
                    void handleDownloadPdf();
                  }}
                >
                  <Icon name="download" size={20} />
                  <span>{pdfBusy ? t('creatingPdf') : t('pdf')}</span>
                </BigButton>
                <BigButton
                  variant="brand"
                  disabled={pdfBusy || report.entries.length === 0}
                  onClick={handleDownloadCsv}
                >
                  <Icon name="download" size={20} />
                  <span>{t('csv')}</span>
                </BigButton>
              </div>
              <p className="settings-note">{t('pdfNoteHint')}</p>
            </div>

            {exportError && (
              <p className="home-error" role="alert">
                <Icon name="warning" size={20} />
                <span>{exportError}</span>
              </p>
            )}

            <section className="home-list-section" aria-label={t('entries')}>
              {report.entries.length === 0 ? (
                <EmptyState
                  message={t('noEntriesInPeriod')}
                  showIllustration={false}
                />
              ) : (
                <div className="entry-list">
                  {report.entries.map((entry) => (
                    <EntryRow
                      key={entry.id}
                      entry={entry}
                      cashLabel={t('cash')}
                      onlineLabel={t('online')}
                      inLabel={t('in')}
                      outLabel={t('out')}
                      dateText={formatDisplayDate(entry.dayKey, language)}
                      onClick={onSelectEntry}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <Toast message={toast} />
    </div>
  );
}
