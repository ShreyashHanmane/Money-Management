import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  createCalculatorState,
  evaluateTokens,
  formatExpression,
  pressBackspace,
  pressClear,
  pressDecimal,
  pressDigit,
  pressEquals,
  pressMemoryAdd,
  pressMemoryClear,
  pressMemoryRecall,
  pressMemorySubtract,
  pressOperator,
  pressPercent,
  type CalculatorState,
} from '../../core/calculator';
import {
  fromLocalDateTimeInputValue,
  toLocalDateTimeInputValue,
} from '../../core/dates';
import type { EntryType, PaymentMode } from '../../core/money';
import type { DataResult, EntryRecord } from '../../data/db';
import { MAX_NOTE_LENGTH, type EntryInput } from '../../data/entries';
import { translate, type Language, type TranslationKey } from '../../i18n/t';
import { AmountBox } from '../components/AmountBox';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon } from '../components/Icon';
import { getOverlayBackController } from '../overlayStack';
import { Keypad, type DigitKey } from '../components/Keypad';
import { ModeSwitch } from '../components/ModeSwitch';
import { Toast } from '../components/Toast';
import { TopBar } from '../components/TopBar';
import {
  DEFAULT_PAYMENT_MODE,
  formatDateTimeSummary,
  formatEntryTitle,
  getCalcErrorKey,
  getSaveErrorKey,
  resolveEntryDisplayAmount,
} from './entryHelpers';

export interface EntryScreenProps {
  type: EntryType;
  language: Language;
  initialEntry?: EntryRecord;
  initialMemoryPaise: number;
  onSave: (input: EntryInput) => Promise<DataResult<EntryRecord>>;
  onDelete?: () => Promise<DataResult<true>>;
  onMemoryChange: (memoryPaise: number) => void;
  onSaved?: (entry: EntryRecord) => void;
  onDeleted?: () => void;
  onBack?: () => void;
  extraActions?: ReactNode;
}

type ActiveInput = 'note' | 'date' | null;

const TOAST_MS = 2400;
const DIGITS = new Set<string>(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);

export function EntryScreen({
  type,
  language,
  initialEntry,
  initialMemoryPaise,
  onSave,
  onDelete,
  onMemoryChange,
  onSaved,
  onDeleted,
  onBack,
  extraActions,
}: EntryScreenProps) {
  const t = (key: TranslationKey) => translate(language, key);

  const [calc, setCalc] = useState<CalculatorState>(() =>
    createCalculatorState(initialEntry?.amountPaise, initialMemoryPaise),
  );
  const [mode, setMode] = useState<PaymentMode>(
    initialEntry?.mode ?? DEFAULT_PAYMENT_MODE,
  );
  const [note, setNote] = useState(initialEntry?.note ?? '');
  const [occurredAt, setOccurredAt] = useState<number>(() =>
    initialEntry?.occurredAt ?? Date.now(),
  );
  const [isCustomDate, setIsCustomDate] = useState(Boolean(initialEntry));
  const [dateInput, setDateInput] = useState(() =>
    toLocalDateTimeInputValue(initialEntry?.occurredAt ?? Date.now()),
  );
  const [dateError, setDateError] = useState<string | null>(null);
  const [activeInput, setActiveInput] = useState<ActiveInput>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const noteInputRef = useRef<HTMLInputElement | null>(null);
  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const skipBackPopRef = useRef(false);

  // Sync memory loaded asynchronously from Dexie on initial startup
  useEffect(() => {
    setCalc((prev) =>
      prev.memoryPaise === initialMemoryPaise
        ? prev
        : { ...prev, memoryPaise: initialMemoryPaise },
    );
  }, [initialMemoryPaise]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const result = useMemo(() => evaluateTokens(calc.tokens), [calc.tokens]);
  const expression = useMemo(() => formatExpression(calc.tokens), [calc.tokens]);
  const displayAmount = useMemo(() => resolveEntryDisplayAmount(result), [result]);
  const title = useMemo(
    () => formatEntryTitle(language, type, result),
    [language, type, result],
  );
  const calcErrorKey = getCalcErrorKey(result.error);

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

  function updateMemory(next: CalculatorState) {
    setCalc(next);
    if (next.memoryPaise !== calc.memoryPaise) {
      onMemoryChange(next.memoryPaise);
    }
  }

  function closeActiveInput() {
    noteInputRef.current?.blur();
    dateInputRef.current?.blur();
    setActiveInput(null);
  }

  function openDateEditor() {
    const base = isCustomDate ? occurredAt : Date.now();
    setDateInput(toLocalDateTimeInputValue(base));
    setDateError(null);
    setActiveInput('date');
    window.requestAnimationFrame(() => {
      dateInputRef.current?.scrollIntoView({ block: 'nearest' });
    });
  }

  function applyDateChange(rawValue: string) {
    setDateInput(rawValue);
    const parsed = fromLocalDateTimeInputValue(rawValue);
    if (parsed === null) {
      setDateError(t('invalidDate'));
      return;
    }
    setDateError(null);
    setOccurredAt(parsed);
    setIsCustomDate(true);
  }

  function resetDateToNow() {
    const now = Date.now();
    setOccurredAt(now);
    setDateInput(toLocalDateTimeInputValue(now));
    setIsCustomDate(false);
    setDateError(null);
    closeActiveInput();
  }

  async function handleSave() {
    if (saving || !result.canSave || result.amountPaise === null) {
      return;
    }
    if (activeInput === 'date' && dateError) {
      return;
    }

    setSaving(true);
    setSaveError(null);

    const saved = await onSave({
      type,
      mode,
      amountPaise: result.amountPaise,
      note,
      occurredAt: isCustomDate ? occurredAt : Date.now(),
    });

    setSaving(false);

    if (!saved.ok) {
      setSaveError(t(getSaveErrorKey(saved.error)));
      return;
    }

    showToast(t('entrySaved'));

    if (!initialEntry) {
      setCalc((prev) => createCalculatorState(undefined, prev.memoryPaise));
      setMode(DEFAULT_PAYMENT_MODE);
      setNote('');
      const now = Date.now();
      setOccurredAt(now);
      setDateInput(toLocalDateTimeInputValue(now));
      setIsCustomDate(false);
      setDateError(null);
      closeActiveInput();
    }

    onSaved?.(saved.data);
  }

  async function handleConfirmDelete() {
    if (!onDelete || deleting || saving) {
      return;
    }

    setDeleting(true);
    setSaveError(null);

    const deleted = await onDelete();
    setDeleting(false);

    if (!deleted.ok) {
      skipBackPopRef.current = false;
      setConfirmOpen(false);
      setSaveError(t('deleteError'));
      return;
    }

    skipBackPopRef.current = true;
    getOverlayBackController()?.consumeTop();
    setConfirmOpen(false);
    showToast(t('entryDeleted'));
    onDeleted?.();
  }

  // Allow hardware keyboard entry on desktop when not typing in note/date fields
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (confirmOpen) {
        return;
      }
      if (activeInput !== null || event.ctrlKey || event.metaKey || event.altKey) {
        if (event.key === 'Escape' && activeInput !== null) {
          closeActiveInput();
        }
        return;
      }

      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (DIGITS.has(event.key)) {
        setCalc((prev) => pressDigit(prev, event.key as DigitKey));
      } else if (event.key === '.') {
        setCalc((prev) => pressDecimal(prev));
      } else if (event.key === '+') {
        setCalc((prev) => pressOperator(prev, '+'));
      } else if (event.key === '-') {
        setCalc((prev) => pressOperator(prev, '-'));
      } else if (event.key === '*') {
        setCalc((prev) => pressOperator(prev, '×'));
      } else if (event.key === '/') {
        event.preventDefault();
        setCalc((prev) => pressOperator(prev, '÷'));
      } else if (event.key === '%') {
        setCalc((prev) => pressPercent(prev));
      } else if (event.key === 'Backspace') {
        setCalc((prev) => pressBackspace(prev));
      } else if (event.key === 'Enter' || event.key === '=') {
        setCalc((prev) => pressEquals(prev));
      } else if (event.key === 'Escape') {
        setCalc((prev) => pressClear(prev));
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeInput, confirmOpen]);

  const dateSummary = formatDateTimeSummary(language, occurredAt, isCustomDate);
  const saveDisabled =
    saving || deleting || !result.canSave || Boolean(activeInput === 'date' && dateError);

  return (
    <div className="entry-screen">
      <TopBar
        title={title}
        variant={type === 'IN' ? 'in' : 'out'}
        showBack={Boolean(onBack)}
        backLabel={t('back')}
        onBack={onBack}
        actions={extraActions}
      />

      <main className="entry-body">
        <div
          onClick={() => {
            if (activeInput !== null) {
              closeActiveInput();
            }
          }}
        >
          <AmountBox
            entryType={type}
            expression={expression}
            displayAmount={displayAmount}
            errorMessage={calcErrorKey ? t(calcErrorKey) : null}
          />
        </div>

        <ModeSwitch
          value={mode}
          cashLabel={t('cash')}
          onlineLabel={t('online')}
          onChange={setMode}
        />

        <div className="entry-field-group">
          <label htmlFor="entry-note" className="sr-only">
            {t('note')}
          </label>
          <div className="entry-note-row">
            <input
              ref={noteInputRef}
              id="entry-note"
              type="text"
              enterKeyHint="done"
              className="entry-input"
              maxLength={MAX_NOTE_LENGTH}
              value={note}
              placeholder={t('note')}
              onChange={(event) => setNote(event.target.value)}
              onFocus={(event) => {
                setActiveInput('note');
                event.currentTarget.scrollIntoView({ block: 'nearest' });
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === 'Escape') {
                  event.preventDefault();
                  closeActiveInput();
                }
              }}
            />
            {activeInput === 'note' && (
              <button
                type="button"
                className="entry-done-btn"
                onClick={closeActiveInput}
              >
                {t('done')}
              </button>
            )}
          </div>
        </div>

        <div className="entry-field-group">
          <div className="entry-date-row">
            <span className="entry-date-label">
              <Icon name="calendar" size={20} />
              <span>
                {t('dateTime')}: <span className="entry-date-value amount-num">{dateSummary}</span>
              </span>
            </span>
            <button
              type="button"
              className="entry-link-btn"
              onClick={activeInput === 'date' ? closeActiveInput : openDateEditor}
            >
              {activeInput === 'date' ? t('done') : t('change')}
            </button>
          </div>

          {activeInput === 'date' && (
            <div className="entry-date-editor">
              <label htmlFor="entry-date-input" className="sr-only">
                {t('dateTime')}
              </label>
              <input
                ref={dateInputRef}
                id="entry-date-input"
                type="datetime-local"
                className="entry-input amount-num"
                value={dateInput}
                onChange={(event) => applyDateChange(event.target.value)}
                onFocus={(event) => {
                  event.currentTarget.scrollIntoView({ block: 'nearest' });
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === 'Escape') {
                    event.preventDefault();
                    closeActiveInput();
                  }
                }}
              />
              {dateError && (
                <p className="entry-error" role="alert">
                  <Icon name="warning" size={20} />
                  <span>{dateError}</span>
                </p>
              )}
              <div className="entry-date-actions">
                <button type="button" className="entry-link-btn" onClick={resetDateToNow}>
                  {t('now')}
                </button>
              </div>
            </div>
          )}
        </div>

        {saveError && (
          <p className="entry-error" role="alert">
            <Icon name="warning" size={20} />
            <span>{saveError}</span>
          </p>
        )}

        <div className="entry-action-row">
          <button
            type="button"
            className={`entry-save-btn ${type === 'IN' ? 'entry-save-btn-in' : 'entry-save-btn-out'}`}
            disabled={saveDisabled}
            aria-busy={saving || undefined}
            onClick={() => {
              void handleSave();
            }}
          >
            <Icon name="check" size={20} />
            <span>{saving ? t('saving') : t('save')}</span>
          </button>

          {initialEntry && onDelete && (
            <button
              type="button"
              className="entry-delete-btn"
              disabled={saving || deleting}
              aria-busy={deleting || undefined}
              onClick={() => {
                skipBackPopRef.current = false;
                setConfirmOpen(true);
              }}
            >
              <Icon name="delete" size={20} />
              <span>{deleting ? t('deleting') : t('delete')}</span>
            </button>
          )}
        </div>

        {activeInput === null && (
          <div className="entry-keypad-wrap">
            <Keypad
              memoryPaise={calc.memoryPaise}
              labels={{
                clear: t('clear'),
                backspace: t('backspace'),
                percent: t('percent'),
                divide: t('divideOp'),
                multiply: t('multiplyOp'),
                subtract: t('subtractOp'),
                add: t('addOp'),
                equals: t('equals'),
                memoryAdd: t('memoryAdd'),
                memorySubtract: t('memorySubtract'),
                memoryRecall: t('memoryRecall'),
              }}
              onDigit={(digit) => setCalc((prev) => pressDigit(prev, digit))}
              onDecimal={() => setCalc((prev) => pressDecimal(prev))}
              onOperator={(operator) => setCalc((prev) => pressOperator(prev, operator))}
              onPercent={() => setCalc((prev) => pressPercent(prev))}
              onBackspace={() => setCalc((prev) => pressBackspace(prev))}
              onClear={() => {
                setCalc((prev) => pressClear(prev));
                setSaveError(null);
              }}
              onEquals={() => setCalc((prev) => pressEquals(prev))}
              onMemoryAdd={() => updateMemory(pressMemoryAdd(calc))}
              onMemorySubtract={() => updateMemory(pressMemorySubtract(calc))}
              onMemoryRecall={() => setCalc((prev) => pressMemoryRecall(prev))}
              onMemoryClear={() => {
                updateMemory(pressMemoryClear(calc));
                showToast(t('memoryCleared'));
              }}
            />
          </div>
        )}
      </main>

      <Toast message={toast} />

      <ConfirmDialog
        open={confirmOpen}
        title={t('confirmDelete')}
        message={t('confirmDeleteBody')}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        confirmVariant="danger"
        pending={deleting}
        pendingLabel={t('deleting')}
        skipBackPopRef={skipBackPopRef}
        onCancel={() => {
          skipBackPopRef.current = false;
          setConfirmOpen(false);
        }}
        onConfirm={() => {
          void handleConfirmDelete();
        }}
      />
    </div>
  );
}
