import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { shouldShowBackupReminder } from '../../backup/backup';
import { toDayKey } from '../../core/dates';
import { formatPaise } from '../../core/money';
import { db, SETTINGS_ROW_ID, type EntryRecord } from '../../data/db';
import { translate, type Language, type TranslationKey } from '../../i18n/t';
import { BigButton } from '../components/BigButton';
import { EmptyState } from '../components/EmptyState';
import { EntryRow } from '../components/EntryRow';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { ReminderStrip } from '../components/ReminderStrip';
import { SummaryCard } from '../components/SummaryCard';
import { TopBar } from '../components/TopBar';
import { buildHomeSummary, formatDisplayDate } from './homeHelpers';

export interface HomeScreenProps {
  language: Language;
  onAddIn: () => void;
  onAddOut: () => void;
  onOpenReport: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onSelectEntry?: (entry: EntryRecord) => void;
}

export function HomeScreen({
  language,
  onAddIn,
  onAddOut,
  onOpenReport,
  onOpenSettings,
  onOpenHelp,
  onSelectEntry,
}: HomeScreenProps) {
  const t = (key: TranslationKey) => translate(language, key);

  const queryState = useLiveQuery(
    async () => {
      try {
        const [list, settingsRow] = await Promise.all([
          db.entries.toArray(),
          db.settings.get(SETTINGS_ROW_ID),
        ]);
        const lastBackupAt =
          typeof settingsRow?.lastBackupAt === 'number'
            ? settingsRow.lastBackupAt
            : null;
        return { loading: false, error: false, entries: list, lastBackupAt };
      } catch {
        return { loading: false, error: true, entries: [] as EntryRecord[], lastBackupAt: null };
      }
    },
    [],
    { loading: true, error: false, entries: [] as EntryRecord[], lastBackupAt: null as number | null },
  );

  const now = Date.now();
  const todayKey = toDayKey(now);
  const summary = useMemo(
    () => buildHomeSummary(queryState.entries, todayKey),
    [queryState.entries, todayKey],
  );
  const showReminder = shouldShowBackupReminder(
    queryState.lastBackupAt,
    now,
    queryState.entries.length,
  );

  const entryCount = summary.todayEntries.length;
  const countWord = entryCount === 1 ? t('entrySingular') : t('entries');
  const dateHeader = `${formatDisplayDate(todayKey, language)} · ${entryCount} ${countWord}`;

  return (
    <div className="home-screen">
      <TopBar
        title={t('appName')}
        variant="brand"
        showBack={false}
        leading={<Logo size={32} variant="mark" />}
        actions={
          <>
            <button
              type="button"
              className="topbar-icon-btn"
              aria-label={t('settings')}
              onClick={onOpenSettings}
            >
              <Icon name="settings" />
            </button>
            <button
              type="button"
              className="topbar-icon-btn"
              aria-label={t('help')}
              onClick={onOpenHelp}
            >
              <Icon name="help" />
            </button>
          </>
        }
      />

      {showReminder && (
        <ReminderStrip
          message={t('backupReminder')}
          onClick={onOpenSettings}
        />
      )}

      <main className="home-body">
        {queryState.loading ? (
          <div className="empty-state">
            <p className="empty-state-text" role="status" aria-live="polite">
              {t('loading')}
            </p>
          </div>
        ) : queryState.error ? (
          <p className="home-error" role="alert">
            <Icon name="warning" size={20} />
            <span>{t('readError')}</span>
          </p>
        ) : (
          <>
            <SummaryCard
              all={summary.all}
              today={summary.today}
              labels={{
                totalBalance: t('totalBalance'),
                todayBalance: t('todayBalance'),
                cash: t('cash'),
                online: t('online'),
              }}
            />

            <BigButton variant="brand" onClick={onOpenReport}>
              <Icon name="report" size={20} />
              <span>{t('viewReport')}</span>
            </BigButton>

            <section className="home-list-section" aria-label={t('entries')}>
              <div className="home-list-header">
                <h2 className="home-date-count amount-num">{dateHeader}</h2>
                <span className="home-day-totals amount-num">
                  <span className="amount-out">
                    {t('outLabel')} {formatPaise(summary.today.total.outPaise)}
                  </span>
                  <span className="amount-in">
                    {t('inLabel')} {formatPaise(summary.today.total.inPaise)}
                  </span>
                </span>
              </div>

              {summary.todayEntries.length === 0 ? (
                <EmptyState
                  message={summary.hasAnyEntries ? t('noEntriesToday') : t('addFirst')}
                  showIllustration={!summary.hasAnyEntries}
                />
              ) : (
                <div className="entry-list">
                  {summary.todayEntries.map((entry) => (
                    <EntryRow
                      key={entry.id}
                      entry={entry}
                      cashLabel={t('cash')}
                      onlineLabel={t('online')}
                      inLabel={t('in')}
                      outLabel={t('out')}
                      onClick={onSelectEntry}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <div className="home-bottom-bar">
        <BigButton variant="out" onClick={onAddOut}>
          <Icon name="minus" size={20} />
          <span>{t('out')}</span>
        </BigButton>
        <BigButton variant="in" onClick={onAddIn}>
          <Icon name="plus" size={20} />
          <span>{t('in')}</span>
        </BigButton>
      </div>
    </div>
  );
}
