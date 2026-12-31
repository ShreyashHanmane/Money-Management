import { formatTimeHHMM } from '../../core/dates';
import { formatPaise } from '../../core/money';
import type { EntryRecord } from '../../data/db';

export interface EntryRowProps {
  entry: EntryRecord;
  cashLabel: string;
  onlineLabel: string;
  inLabel: string;
  outLabel: string;
  dateText?: string;
  onClick?: (entry: EntryRecord) => void;
}

export function EntryRow({
  entry,
  cashLabel,
  onlineLabel,
  inLabel,
  outLabel,
  dateText,
  onClick,
}: EntryRowProps) {
  const isIn = entry.type === 'IN';
  const signedPaise = isIn ? entry.amountPaise : -entry.amountPaise;
  const amountText = formatPaise(signedPaise, { showPlus: true });
  const modeText = entry.mode === 'CASH' ? cashLabel : onlineLabel;
  const typeText = isIn ? inLabel : outLabel;
  const timeText = formatTimeHHMM(entry.occurredAt);

  const content = (
    <>
      <div className="entry-row-main">
        <div className="entry-row-meta">
          {dateText && (
            <>
              <span className="amount-num">{dateText}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="amount-num">{timeText}</span>
          <span aria-hidden="true">·</span>
          <span>{modeText}</span>
          <span aria-hidden="true">·</span>
          <span>{typeText}</span>
        </div>
        {entry.note && <div className="entry-row-note">{entry.note}</div>}
      </div>
      <span className={`entry-row-amount amount-num ${isIn ? 'amount-in' : 'amount-out'}`}>
        {amountText}
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className="entry-row entry-row-btn"
        onClick={() => onClick(entry)}
      >
        {content}
      </button>
    );
  }

  return <div className="entry-row">{content}</div>;
}
