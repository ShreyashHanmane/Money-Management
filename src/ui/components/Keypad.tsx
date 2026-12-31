import { useEffect, useRef } from 'react';
import type { CalcOperator } from '../../core/calculator';
import { formatPaise } from '../../core/money';
import { Icon } from './Icon';

export type DigitKey =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '00';

export interface KeypadLabels {
  clear: string;
  backspace: string;
  percent: string;
  divide: string;
  multiply: string;
  subtract: string;
  add: string;
  equals: string;
  memoryAdd: string;
  memorySubtract: string;
  memoryRecall: string;
}

export interface KeypadProps {
  memoryPaise: number;
  labels: KeypadLabels;
  onDigit: (digit: DigitKey) => void;
  onDecimal: () => void;
  onOperator: (operator: CalcOperator) => void;
  onPercent: () => void;
  onBackspace: () => void;
  onClear: () => void;
  onEquals: () => void;
  onMemoryAdd: () => void;
  onMemorySubtract: () => void;
  onMemoryRecall: () => void;
  onMemoryClear: () => void;
}

const LONG_PRESS_MS = 600;

export function Keypad({
  memoryPaise,
  labels,
  onDigit,
  onDecimal,
  onOperator,
  onPercent,
  onBackspace,
  onClear,
  onEquals,
  onMemoryAdd,
  onMemorySubtract,
  onMemoryRecall,
  onMemoryClear,
}: KeypadProps) {
  const timerRef = useRef<number | null>(null);
  const longPressedRef = useRef(false);

  function cancelLongPress() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  useEffect(() => {
    return () => cancelLongPress();
  }, []);

  function handleMrPointerDown() {
    longPressedRef.current = false;
    cancelLongPress();
    timerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      timerRef.current = null;
      onMemoryClear();
    }, LONG_PRESS_MS);
  }

  function handleMrClick() {
    if (longPressedRef.current) {
      longPressedRef.current = false;
      return;
    }
    onMemoryRecall();
  }

  return (
    <div className="keypad">
      <button type="button" className="keypad-key keypad-key-clear" aria-label={labels.clear} onClick={onClear}>
        C
      </button>
      <button type="button" className="keypad-key keypad-key-op" aria-label={labels.backspace} onClick={onBackspace}>
        <Icon name="backspace" size={24} className="icon-directional" />
      </button>
      <button type="button" className="keypad-key keypad-key-op" aria-label={labels.percent} onClick={onPercent}>
        %
      </button>
      <button type="button" className="keypad-key keypad-key-op" aria-label={labels.divide} onClick={() => onOperator('÷')}>
        ÷
      </button>

      <button type="button" className="keypad-key amount-num" onClick={() => onDigit('7')}>7</button>
      <button type="button" className="keypad-key amount-num" onClick={() => onDigit('8')}>8</button>
      <button type="button" className="keypad-key amount-num" onClick={() => onDigit('9')}>9</button>
      <button type="button" className="keypad-key keypad-key-op" aria-label={labels.multiply} onClick={() => onOperator('×')}>
        ×
      </button>

      <button type="button" className="keypad-key amount-num" onClick={() => onDigit('4')}>4</button>
      <button type="button" className="keypad-key amount-num" onClick={() => onDigit('5')}>5</button>
      <button type="button" className="keypad-key amount-num" onClick={() => onDigit('6')}>6</button>
      <button type="button" className="keypad-key keypad-key-op" aria-label={labels.subtract} onClick={() => onOperator('-')}>
        −
      </button>

      <button type="button" className="keypad-key amount-num" onClick={() => onDigit('1')}>1</button>
      <button type="button" className="keypad-key amount-num" onClick={() => onDigit('2')}>2</button>
      <button type="button" className="keypad-key amount-num" onClick={() => onDigit('3')}>3</button>
      <button type="button" className="keypad-key keypad-key-op" aria-label={labels.add} onClick={() => onOperator('+')}>
        +
      </button>

      <button type="button" className="keypad-key" onClick={onDecimal}>.</button>
      <button type="button" className="keypad-key amount-num" onClick={() => onDigit('0')}>0</button>
      <button type="button" className="keypad-key amount-num" onClick={() => onDigit('00')}>00</button>
      <button type="button" className="keypad-key keypad-key-eq" aria-label={labels.equals} onClick={onEquals}>
        =
      </button>

      <button type="button" className="keypad-key keypad-key-mem" aria-label={labels.memoryAdd} onClick={onMemoryAdd}>
        M+
      </button>
      <button type="button" className="keypad-key keypad-key-mem" aria-label={labels.memorySubtract} onClick={onMemorySubtract}>
        M−
      </button>
      <button
        type="button"
        className="keypad-key keypad-key-mem keypad-key-mr"
        aria-label={labels.memoryRecall}
        onPointerDown={handleMrPointerDown}
        onPointerUp={cancelLongPress}
        onPointerLeave={cancelLongPress}
        onPointerCancel={cancelLongPress}
        onContextMenu={(event) => event.preventDefault()}
        onClick={handleMrClick}
      >
        <span>MR</span>
        {memoryPaise !== 0 && (
          <span className="keypad-mr-value amount-num">{formatPaise(memoryPaise)}</span>
        )}
      </button>
    </div>
  );
}
