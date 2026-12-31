import type { ReactNode } from 'react';

export interface BigButtonProps {
  variant?: 'brand' | 'in' | 'out';
  disabled?: boolean;
  busy?: boolean;
  fullWidth?: boolean;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}

export function BigButton({
  variant = 'brand',
  disabled = false,
  busy = false,
  fullWidth = true,
  onClick,
  children,
  className,
}: BigButtonProps) {
  const classes = [
    'big-btn',
    `big-btn-${variant}`,
    fullWidth ? 'big-btn-full' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={classes}
      disabled={disabled}
      aria-busy={busy || undefined}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
