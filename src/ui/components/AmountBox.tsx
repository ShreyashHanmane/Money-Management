import type { EntryType } from '../../core/money';
import { Icon } from './Icon';

export interface AmountBoxProps {
  entryType: EntryType;
  expression: string;
  displayAmount: string;
  errorMessage?: string | null;
}

export function AmountBox({
  entryType,
  expression,
  displayAmount,
  errorMessage,
}: AmountBoxProps) {
  const ruleClass =
    entryType === 'IN' ? 'amount-box-value-in' : 'amount-box-value-out';

  return (
    <div className="amount-box">
      <p className="amount-box-expr amount-num" aria-live="polite">
        {expression}
      </p>
      <p className={`amount-box-value amount-num ${ruleClass}`} aria-live="polite">
        {displayAmount}
      </p>
      {errorMessage && (
        <p className="amount-box-error" role="alert">
          <Icon name="warning" size={20} />
          <span>{errorMessage}</span>
        </p>
      )}
    </div>
  );
}
