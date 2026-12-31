import type { PaymentMode } from '../../core/money';
import { Icon } from './Icon';

export interface ModeSwitchProps {
  value: PaymentMode;
  cashLabel: string;
  onlineLabel: string;
  onChange: (mode: PaymentMode) => void;
}

export function ModeSwitch({
  value,
  cashLabel,
  onlineLabel,
  onChange,
}: ModeSwitchProps) {
  return (
    <div className="mode-switch" role="radiogroup">
      <button
        type="button"
        role="radio"
        aria-checked={value === 'CASH'}
        className={`mode-switch-btn ${value === 'CASH' ? 'mode-switch-btn-active' : ''}`}
        onClick={() => onChange('CASH')}
      >
        {value === 'CASH' ? <Icon name="check" size={20} /> : <Icon name="cash" size={20} />}
        <span>{cashLabel}</span>
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={value === 'ONLINE'}
        className={`mode-switch-btn ${value === 'ONLINE' ? 'mode-switch-btn-active' : ''}`}
        onClick={() => onChange('ONLINE')}
      >
        {value === 'ONLINE' ? <Icon name="check" size={20} /> : <Icon name="online" size={20} />}
        <span>{onlineLabel}</span>
      </button>
    </div>
  );
}
