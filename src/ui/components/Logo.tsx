export interface LogoProps {
  size?: number;
  variant?: 'badge' | 'mark';
  label?: string;
}

export function Logo({ size = 32, variant = 'badge', label }: LogoProps) {
  const isDecorative = !label;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      role={isDecorative ? undefined : 'img'}
      aria-label={isDecorative ? undefined : label}
      aria-hidden={isDecorative ? true : undefined}
      className="logo-mark"
    >
      {variant === 'badge' && (
        <rect width="64" height="64" rx="14" fill="var(--color-brand)" />
      )}
      <circle cx="32" cy="17" r="8.5" fill="var(--color-brand-accent)" />
      <circle cx="32" cy="17" r="5" stroke="var(--color-brand)" strokeWidth="2" />
      <path
        d="M14 31H50L54 40H10L14 31Z"
        stroke="var(--color-brand-accent)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M22 35.5H42"
        stroke="var(--color-brand-accent)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="10" y="40" width="44" height="14" rx="3" fill="var(--color-brand-accent)" />
      <rect x="26" y="45.5" width="12" height="3" rx="1.5" fill="var(--color-brand)" />
    </svg>
  );
}
