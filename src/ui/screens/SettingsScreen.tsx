import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { canShareBackupFile, runBackupAction } from '../../backup/backup';
import { MAX_BACKUP_BYTES } from '../../backup/format';
import {
  mergeBackupData,
  prepareRestoreFile,
  replaceAllWithSafetyCopy,
  restoreSafetyCopy,
  type PreparedRestore,
  type RestoreErrorCode,
} from '../../backup/restore';
import { formatTimeHHMM, toDayKey } from '../../core/dates';
import { formatPaise } from '../../core/money';
import {
  db,
  SAFETY_COPY_ROW_ID,
  SETTINGS_ROW_ID,
  type AppSettingsData,
} from '../../data/db';
import { translate, type Language, type TranslationKey } from '../../i18n/t';
import { BigButton } from '../components/BigButton';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon } from '../components/Icon';
import { Toast } from '../components/Toast';
import { TopBar } from '../components/TopBar';
import { getPwaInstallController, type InstallSnapshot } from '../pwaInstall';
import { formatDisplayDate } from './homeHelpers';

export interface SettingsScreenProps {
  language: Language;
  onLanguageChange: (language: Language) => void;
  onSettingsRestored: (settings: AppSettingsData) => void;
  onBack: () => void;
}

const TOAST_MS = 3000;

function mapRestoreErrorKey(error: RestoreErrorCode): TranslationKey {
  switch (error) {
    case 'UPDATE_APP':
      return 'updateApp';
    case 'WRONG_PASSWORD':
      return 'wrongPassword';
    case 'PASSWORD_REQUIRED':
    case 'EMPTY_PASSWORD':
      return 'passwordNeeded';
    case 'FILE_TOO_LARGE':
      return 'fileTooLarge';
    case 'STORAGE_FULL':
      return 'storageFullError';
    case 'DB_ERROR':
      return 'restoreError';
    default:
      return 'badFile';
  }
}

export function SettingsScreen({
  language,
  onLanguageChange,
  onSettingsRestored,
  onBack,
}: SettingsScreenProps) {
  const t = (key: TranslationKey) => translate(language, key);

  // Backup sheet state
  const [backupOpen, setBackupOpen] = useState(false);
  const [backupPassword, setBackupPassword] = useState('');
  const [showBackupPassword, setShowBackupPassword] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [backupInfo, setBackupInfo] = useState<string | null>(null);

  // Restore sheet state
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreRawText, setRestoreRawText] = useState<string | null>(null);
  const [restoreNeedsPassword, setRestoreNeedsPassword] = useState(false);
  const [restorePassword, setRestorePassword] = useState('');
  const [showRestorePassword, setShowRestorePassword] = useState(false);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [restoreStatusKey, setRestoreStatusKey] = useState<'unlockingBackup' | 'restoring'>('unlockingBackup');
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [prepared, setPrepared] = useState<PreparedRestore | null>(null);
  const [replaceConfirmOpen, setReplaceConfirmOpen] = useState(false);
  const [safetyConfirmOpen, setSafetyConfirmOpen] = useState(false);
  const [safetyBusy, setSafetyBusy] = useState(false);
  const [installBusy, setInstallBusy] = useState(false);
  const [installSnapshot, setInstallSnapshot] = useState<InstallSnapshot>(
    () => getPwaInstallController()?.getSnapshot() ?? { mode: 'manual' },
  );
  const [showInstallHint, setShowInstallHint] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canShare = useMemo(() => canShareBackupFile(), []);

  const lastBackupAt = useLiveQuery(
    async () => {
      try {
        const row = await db.settings.get(SETTINGS_ROW_ID);
        return typeof row?.lastBackupAt === 'number' ? row.lastBackupAt : null;
      } catch {
        return null;
      }
    },
    [],
    undefined as number | null | undefined,
  );

  const safetyCopyInfo = useLiveQuery(
    async () => {
      try {
        const row = await db.safetyCopies.get(SAFETY_COPY_ROW_ID);
        if (!row) {
          return null;
        }
        return { savedAt: row.savedAt, entryCount: row.entries.length };
      } catch {
        return null;
      }
    },
    [],
    null as { savedAt: number; entryCount: number } | null,
  );

  useEffect(() => {
    const controller = getPwaInstallController();
    if (!controller) {
      return;
    }
    setInstallSnapshot(controller.getSnapshot());
    return controller.subscribe(setInstallSnapshot);
  }, []);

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
    }, TOAST_MS);
  }

  function closeBackupSheet() {
    setBackupOpen(false);
    setBackupPassword('');
    setShowBackupPassword(false);
    setBackupError(null);
    setBackupInfo(null);
  }

  function resetRestoreState() {
    setRestoreRawText(null);
    setRestoreNeedsPassword(false);
    setRestorePassword('');
    setShowRestorePassword(false);
    setRestoreError(null);
    setPrepared(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function closeRestoreSheet() {
    setReplaceConfirmOpen(false);
    setRestoreOpen(false);
    resetRestoreState();
  }

  async function handleBackup(method: 'share' | 'download') {
    if (backupBusy) {
      return;
    }

    setBackupBusy(true);
    setBackupError(null);
    setBackupInfo(null);

    const result = await runBackupAction({ method, password: backupPassword });
    setBackupBusy(false);

    if (!result.ok) {
      if (result.error === 'CANCELLED') {
        setBackupInfo(t('shareCancelled'));
      } else {
        setBackupError(t('backupFailed'));
      }
      return;
    }

    setBackupPassword('');
    setShowBackupPassword(false);
    const doneMessage = result.dateSaveFailed ? t('backupDateError') : t('backupStarted');
    setBackupInfo(doneMessage);
    showToast(doneMessage);
  }

  async function handleFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    resetRestoreState();
    setRestoreOpen(true);

    if (file.size > MAX_BACKUP_BYTES) {
      setRestoreError(t('fileTooLarge'));
      return;
    }

    setRestoreStatusKey('unlockingBackup');
    setRestoreBusy(true);
    let text: string;
    try {
      text = await file.text();
    } catch {
      setRestoreBusy(false);
      setRestoreError(t('badFile'));
      return;
    }

    const result = await prepareRestoreFile(text);
    setRestoreBusy(false);

    if (!result.ok) {
      if (result.error === 'PASSWORD_REQUIRED') {
        setRestoreRawText(text);
        setRestoreNeedsPassword(true);
        return;
      }
      setRestoreError(t(mapRestoreErrorKey(result.error)));
      return;
    }

    setPrepared(result.data);
  }

  async function handleUnlockRestore() {
    if (restoreBusy || !restoreRawText) {
      return;
    }

    setRestoreStatusKey('unlockingBackup');
    setRestoreBusy(true);
    setRestoreError(null);

    const result = await prepareRestoreFile(restoreRawText, restorePassword);
    setRestoreBusy(false);

    if (!result.ok) {
      setRestoreError(t(mapRestoreErrorKey(result.error)));
      return;
    }

    setRestorePassword('');
    setShowRestorePassword(false);
    setRestoreNeedsPassword(false);
    setPrepared(result.data);
  }

  async function handleMerge() {
    if (restoreBusy || !prepared) {
      return;
    }

    setRestoreStatusKey('restoring');
    setRestoreBusy(true);
    setRestoreError(null);

    const merged = await mergeBackupData(prepared.unlocked.data);
    setRestoreBusy(false);

    if (!merged.ok) {
      setRestoreError(t(mapRestoreErrorKey(merged.error)));
      return;
    }

    const message = `${t('mergeDone')} · ${t('addedLabel')}: ${merged.data.addedCount}, ${t('skippedLabel')}: ${merged.data.skippedCount}`;
    closeRestoreSheet();
    showToast(message);
  }

  async function handleConfirmReplace() {
    if (restoreBusy || !prepared) {
      return;
    }

    setRestoreStatusKey('restoring');
    setRestoreBusy(true);
    setRestoreError(null);

    const replaced = await replaceAllWithSafetyCopy(prepared.unlocked.data);
    setRestoreBusy(false);
    setReplaceConfirmOpen(false);

    if (!replaced.ok) {
      setRestoreError(t(mapRestoreErrorKey(replaced.error)));
      return;
    }

    onSettingsRestored(replaced.data.settings);
    closeRestoreSheet();
    showToast(translate(replaced.data.settings.language, 'replaceDone'));
  }

  async function handleConfirmRestoreSafety() {
    if (safetyBusy) {
      return;
    }

    setSafetyBusy(true);
    const restored = await restoreSafetyCopy();
    setSafetyBusy(false);
    setSafetyConfirmOpen(false);

    if (!restored.ok) {
      showToast(t('restoreError'));
      return;
    }

    onSettingsRestored(restored.data.settings);
    showToast(translate(restored.data.settings.language, 'safetyRestored'));
  }

  async function handleInstallApp() {
    const controller = getPwaInstallController();
    if (!controller) {
      setShowInstallHint(true);
      return;
    }

    const current = controller.getSnapshot();
    if (current.mode === 'prompt') {
      if (installBusy) {
        return;
      }
      setInstallBusy(true);
      const outcome = await controller.triggerInstall();
      setInstallBusy(false);
      if (outcome === 'accepted') {
        showToast(t('installAccepted'));
      } else if (outcome === 'dismissed') {
        showToast(t('installDismissed'));
      }
      return;
    }

    if (current.mode === 'ios' || current.mode === 'manual') {
      setShowInstallHint((prev) => !prev);
    }
  }

  const lastBackupLabel =
    lastBackupAt === undefined
      ? t('loading')
      : lastBackupAt === null
        ? t('never')
        : `${formatDisplayDate(toDayKey(lastBackupAt), language)}, ${formatTimeHHMM(lastBackupAt)}`;

  const previewRangeLabel = (() => {
    const range = prepared?.preview.dateRange;
    if (!range) {
      return '—';
    }
    const start = formatDisplayDate(range.startKey, language);
    const end = formatDisplayDate(range.endKey, language);
    return range.startKey === range.endKey ? start : `${start} – ${end}`;
  })();

  return (
    <div className="home-screen">
      <TopBar
        title={t('settings')}
        variant="brand"
        showBack
        backLabel={t('back')}
        onBack={onBack}
      />

      <main className="settings-body">
        <section className="settings-section" aria-labelledby="settings-lang-heading">
          <h2 id="settings-lang-heading" className="settings-heading">
            {t('language')}
          </h2>
          <div className="settings-lang-switch" role="group" aria-labelledby="settings-lang-heading">
            <button
              type="button"
              className={`settings-lang-btn ${language === 'mr' ? 'settings-lang-btn-active' : ''}`}
              aria-pressed={language === 'mr'}
              onClick={() => onLanguageChange('mr')}
            >
              {language === 'mr' && <Icon name="check" size={20} />}
              <span>{t('langMarathi')}</span>
            </button>
            <button
              type="button"
              className={`settings-lang-btn ${language === 'en' ? 'settings-lang-btn-active' : ''}`}
              aria-pressed={language === 'en'}
              onClick={() => onLanguageChange('en')}
            >
              {language === 'en' && <Icon name="check" size={20} />}
              <span>{t('langEnglish')}</span>
            </button>
          </div>
        </section>

        <section className="settings-section" aria-labelledby="settings-backup-heading">
          <h2 id="settings-backup-heading" className="settings-heading">
            {t('backupTitle')}
          </h2>
          <p className="settings-meta">
            <span>{t('lastBackup')}: </span>
            <strong className="amount-num">{lastBackupLabel}</strong>
          </p>
          <BigButton
            variant="brand"
            onClick={() => {
              setBackupError(null);
              setBackupInfo(null);
              setBackupOpen(true);
            }}
          >
            <Icon name="backup" size={20} />
            <span>{t('backupNow')}</span>
          </BigButton>

          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,text/plain,application/json"
            className="hidden-file-input"
            aria-label={t('chooseBackupFile')}
            onChange={(event) => {
              void handleFileSelected(event);
            }}
          />
          <BigButton
            variant="brand"
            onClick={() => {
              fileInputRef.current?.click();
            }}
          >
            <Icon name="restore" size={20} />
            <span>{t('restore')}</span>
          </BigButton>

          {safetyCopyInfo && (
            <BigButton
              variant="brand"
              disabled={safetyBusy}
              busy={safetyBusy}
              onClick={() => setSafetyConfirmOpen(true)}
            >
              <Icon name="restore" size={20} />
              <span>
                {safetyBusy
                  ? t('restoring')
                  : `${t('safetyCopy')} (${safetyCopyInfo.entryCount})`}
              </span>
            </BigButton>
          )}
          <p className="settings-note">{t('localStorageNote')}</p>
        </section>

        <section className="settings-section" aria-labelledby="settings-install-heading">
          <h2 id="settings-install-heading" className="settings-heading">
            {t('installSectionTitle')}
          </h2>

          {installSnapshot.mode === 'installed' ? (
            <p className="sheet-status" role="status">
              <Icon name="check" size={20} />
              <span>{t('appInstalled')}</span>
            </p>
          ) : (
            <>
              <BigButton
                variant="brand"
                disabled={installBusy}
                busy={installBusy}
                onClick={() => {
                  void handleInstallApp();
                }}
              >
                <Icon name="download" size={20} />
                <span>{t('installApp')}</span>
              </BigButton>

              {showInstallHint && (
                <p className="settings-note" role="status" aria-live="polite">
                  {installSnapshot.mode === 'ios'
                    ? t('installIosHint')
                    : t('installMenuHint')}
                </p>
              )}
            </>
          )}
        </section>
      </main>

      <BottomSheet
        open={backupOpen}
        title={t('backupNow')}
        closeLabel={t('close')}
        busy={backupBusy}
        onClose={closeBackupSheet}
      >
        <div className="sheet-field">
          <label htmlFor="backup-password" className="sheet-label">
            {t('password')}
          </label>
          <div className="sheet-password-row">
            <input
              id="backup-password"
              type={showBackupPassword ? 'text' : 'password'}
              autoComplete="new-password"
              enterKeyHint="done"
              className="entry-input"
              value={backupPassword}
              disabled={backupBusy}
              onChange={(event) => setBackupPassword(event.target.value)}
              onFocus={(event) => {
                event.currentTarget.scrollIntoView({ block: 'nearest' });
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  event.currentTarget.blur();
                }
              }}
            />
            <button
              type="button"
              className="sheet-toggle-btn"
              disabled={backupBusy}
              onClick={() => setShowBackupPassword((prev) => !prev)}
            >
              {showBackupPassword ? t('hidePassword') : t('showPassword')}
            </button>
          </div>
          <p className="sheet-warn">
            <Icon name="warning" size={20} />
            <span>{t('passwordWarn')}</span>
          </p>
        </div>

        {backupBusy && (
          <p className="sheet-status" role="status" aria-live="polite">
            {t('creatingBackup')}
          </p>
        )}

        {backupInfo && (
          <p className="sheet-status" role="status" aria-live="polite">
            <Icon name="check" size={20} />
            <span>{backupInfo}</span>
          </p>
        )}

        {backupError && (
          <p className="home-error" role="alert">
            <Icon name="warning" size={20} />
            <span>{backupError}</span>
          </p>
        )}

        <div className="sheet-actions">
          {canShare && (
            <BigButton
              variant="brand"
              disabled={backupBusy}
              busy={backupBusy}
              onClick={() => {
                void handleBackup('share');
              }}
            >
              <Icon name="share" size={20} />
              <span>{t('share')}</span>
            </BigButton>
          )}
          <BigButton
            variant="brand"
            disabled={backupBusy}
            busy={backupBusy}
            onClick={() => {
              void handleBackup('download');
            }}
          >
            <Icon name="download" size={20} />
            <span>{t('download')}</span>
          </BigButton>
        </div>
      </BottomSheet>

      <BottomSheet
        open={restoreOpen}
        title={t('restore')}
        closeLabel={t('close')}
        busy={restoreBusy}
        onClose={closeRestoreSheet}
      >
        {restoreBusy && (
          <p className="sheet-status" role="status" aria-live="polite">
            {t(restoreStatusKey)}
          </p>
        )}

        {restoreNeedsPassword && !prepared && (
          <div className="sheet-field">
            <label htmlFor="restore-password" className="sheet-label">
              {t('passwordNeeded')}
            </label>
            <div className="sheet-password-row">
              <input
                id="restore-password"
                type={showRestorePassword ? 'text' : 'password'}
                autoComplete="current-password"
                enterKeyHint="go"
                className="entry-input"
                value={restorePassword}
                disabled={restoreBusy}
                onChange={(event) => setRestorePassword(event.target.value)}
                onFocus={(event) => {
                  event.currentTarget.scrollIntoView({ block: 'nearest' });
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !restoreBusy && restorePassword.length > 0) {
                    event.preventDefault();
                    void handleUnlockRestore();
                  }
                }}
              />
              <button
                type="button"
                className="sheet-toggle-btn"
                disabled={restoreBusy}
                onClick={() => setShowRestorePassword((prev) => !prev)}
              >
                {showRestorePassword ? t('hidePassword') : t('showPassword')}
              </button>
            </div>
            <BigButton
              variant="brand"
              disabled={restoreBusy || restorePassword.length === 0}
              busy={restoreBusy}
              onClick={() => {
                void handleUnlockRestore();
              }}
            >
              <Icon name="lock" size={20} />
              <span>{t('unlock')}</span>
            </BigButton>
          </div>
        )}

        {restoreError && (
          <p className="home-error" role="alert">
            <Icon name="warning" size={20} />
            <span>{restoreError}</span>
          </p>
        )}

        {prepared && (
          <>
            <div className="restore-preview-card">
              <div className="restore-preview-row">
                <span>{t('entries')}</span>
                <strong className="amount-num">{prepared.preview.entryCount}</strong>
              </div>
              <div className="restore-preview-row">
                <span>{t('dateRange')}</span>
                <strong className="amount-num">{previewRangeLabel}</strong>
              </div>
              <div className="restore-preview-row">
                <span>{t('cash')}</span>
                <strong className="amount-num">
                  {formatPaise(prepared.preview.cashBalancePaise)}
                </strong>
              </div>
              <div className="restore-preview-row">
                <span>{t('online')}</span>
                <strong className="amount-num">
                  {formatPaise(prepared.preview.onlineBalancePaise)}
                </strong>
              </div>
              <div className="restore-preview-row restore-preview-total">
                <span>{t('balance')}</span>
                <strong className="amount-num double-rule">
                  {formatPaise(prepared.preview.totalBalancePaise)}
                </strong>
              </div>
            </div>

            <p className="settings-note">{t('mergeDeletedNote')}</p>

            <div className="sheet-actions">
              <BigButton
                variant="brand"
                disabled={restoreBusy}
                busy={restoreBusy}
                onClick={() => {
                  void handleMerge();
                }}
              >
                <Icon name="restore" size={20} />
                <span>{t('merge')}</span>
              </BigButton>
              <BigButton
                variant="brand"
                disabled={restoreBusy}
                busy={restoreBusy}
                onClick={() => setReplaceConfirmOpen(true)}
              >
                <Icon name="warning" size={20} />
                <span>{t('replaceAll')}</span>
              </BigButton>
            </div>
          </>
        )}
      </BottomSheet>

      <ConfirmDialog
        open={replaceConfirmOpen}
        title={t('confirmReplaceTitle')}
        message={t('confirmReplaceBody')}
        confirmLabel={t('replaceAll')}
        cancelLabel={t('cancel')}
        confirmVariant="danger"
        confirmIcon="warning"
        pending={restoreBusy}
        pendingLabel={t('restoring')}
        onCancel={() => setReplaceConfirmOpen(false)}
        onConfirm={() => {
          void handleConfirmReplace();
        }}
      />

      <ConfirmDialog
        open={safetyConfirmOpen}
        title={t('confirmSafetyTitle')}
        message={
          safetyCopyInfo
            ? `${t('confirmSafetyBody')} (${t('safetyCopySaved')}: ${formatDisplayDate(toDayKey(safetyCopyInfo.savedAt), language)}, ${formatTimeHHMM(safetyCopyInfo.savedAt)})`
            : t('confirmSafetyBody')
        }
        confirmLabel={t('safetyCopy')}
        cancelLabel={t('cancel')}
        confirmVariant="danger"
        confirmIcon="restore"
        pending={safetyBusy}
        pendingLabel={t('restoring')}
        onCancel={() => setSafetyConfirmOpen(false)}
        onConfirm={() => {
          void handleConfirmRestoreSafety();
        }}
      />

      <Toast message={toast} />
    </div>
  );
}
