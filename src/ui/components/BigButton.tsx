import type { ReactNode } from 'react';

export interface BigButtonProps {
  variant?: 'brand' | 'in' | 'out';
  disabled?: boolean;
  fullWidth?: boolean;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}

export function BigButton({
  variant = 'brand',
  disabled = false,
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
    <button type="button" className={classes} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}
