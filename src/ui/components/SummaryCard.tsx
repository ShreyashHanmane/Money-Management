import { formatPaise, type MoneyTotals } from '../../core/money';

export interface SummaryCardProps {
  all: MoneyTotals;
  today: MoneyTotals;
  labels: {
    totalBalance: string;
    todayBalance: string;
    cash: string;
    online: string;
  };
}

function BalanceText({ paise, emphasis }: { paise: number; emphasis?: boolean }) {
  const isNegative = paise < 0;
  const classes = [
    emphasis ? 'summary-amount' : 'summary-split-amount',
    'amount-num',
    emphasis ? 'double-rule' : '',
    isNegative ? 'amount-negative' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return <span className={classes}>{formatPaise(paise)}</span>;
}

export function SummaryCard({ all, today, labels }: SummaryCardProps) {
  return (
    <section className="summary-card" aria-label={labels.totalBalance}>
      <div className="summary-group">
        <div className="summary-main-row">
          <span className="summary-label">{labels.totalBalance}</span>
          <BalanceText paise={all.total.balancePaise} emphasis />
        </div>
        <div className="summary-split-row">
          <span>
            {labels.cash} <BalanceText paise={all.cash.balancePaise} />
          </span>
          <span>
            {labels.online} <BalanceText paise={all.online.balancePaise} />
          </span>
        </div>
      </div>

      <hr className="summary-divider" />

      <div className="summary-group">
        <div className="summary-main-row">
          <span className="summary-label">{labels.todayBalance}</span>
          <BalanceText paise={today.total.balancePaise} emphasis />
        </div>
        <div className="summary-split-row">
          <span>
            {labels.cash} <BalanceText paise={today.cash.balancePaise} />
          </span>
          <span>
            {labels.online} <BalanceText paise={today.online.balancePaise} />
          </span>
        </div>
      </div>
    </section>
  );
}
