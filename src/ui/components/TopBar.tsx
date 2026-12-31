import type { ReactNode } from 'react';
import { Icon } from './Icon';

export interface TopBarProps {
  title: string;
  variant?: 'brand' | 'in' | 'out';
  showBack?: boolean;
  backLabel?: string;
  onBack?: () => void;
  leading?: ReactNode;
  actions?: ReactNode;
}

export function TopBar({
  title,
  variant = 'brand',
  showBack = false,
  backLabel,
  onBack,
  leading,
  actions,
}: TopBarProps) {
  const variantClass =
    variant === 'in' ? 'topbar-in' : variant === 'out' ? 'topbar-out' : '';

  return (
    <header className={`topbar ${variantClass}`}>
      <div className="topbar-start">
        {showBack && onBack && (
          <button
            type="button"
            className="topbar-icon-btn"
            aria-label={backLabel}
            onClick={onBack}
          >
            <Icon name="back" />
          </button>
        )}
        {leading}
        <h1 className="topbar-title">{title}</h1>
      </div>
      {actions && <div className="topbar-actions">{actions}</div>}
    </header>
  );
}
