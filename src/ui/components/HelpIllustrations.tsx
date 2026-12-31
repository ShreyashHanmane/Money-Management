export type HelpIllustrationName = 'add' | 'edit' | 'report' | 'backup' | 'install';

export function HelpIllustration({ name }: { name: HelpIllustrationName }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 90"
      width="120"
      height="90"
      fill="none"
      aria-hidden="true"
      className="help-step-img"
    >
      <rect width="120" height="90" rx="10" fill="var(--color-surface)" stroke="var(--color-divider)" strokeWidth="2" />
      {name === 'add' && (
        <>
          <rect x="20" y="54" width="36" height="20" rx="4" fill="var(--color-out)" />
          <path d="M32 64h12" stroke="var(--color-on-out)" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="64" y="54" width="36" height="20" rx="4" fill="var(--color-in)" />
          <path d="M76 64h12M82 58v12" stroke="var(--color-on-in)" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="60" cy="30" r="14" fill="var(--color-brand-accent)" stroke="var(--color-brand)" strokeWidth="2" />
          <circle cx="60" cy="30" r="8" stroke="var(--color-brand)" strokeWidth="1.5" />
        </>
      )}
      {name === 'edit' && (
        <>
          <rect x="18" y="22" width="84" height="18" rx="4" fill="var(--color-surface-pressed)" />
          <rect x="18" y="48" width="84" height="18" rx="4" fill="var(--color-surface-pressed)" />
          <path d="M26 31h32M26 57h26" stroke="var(--color-brand)" strokeWidth="2.5" strokeLinecap="round" />
          <g transform="rotate(-35 76 52)">
            <rect x="56" y="46" width="36" height="10" rx="2.5" fill="var(--color-brand)" />
            <polygon points="92,46 101,51 92,56" fill="var(--color-brand-accent)" />
          </g>
        </>
      )}
      {name === 'report' && (
        <>
          <rect x="30" y="14" width="60" height="62" rx="5" fill="var(--color-surface)" stroke="var(--color-brand)" strokeWidth="2.5" />
          <path d="M40 28h40M40 40h28M40 52h40M40 62h24" stroke="var(--color-divider)" strokeWidth="3" strokeLinecap="round" />
          <path d="M40 40h18" stroke="var(--color-in)" strokeWidth="3" strokeLinecap="round" />
          <path d="M40 52h12" stroke="var(--color-out)" strokeWidth="3" strokeLinecap="round" />
          <rect x="66" y="56" width="14" height="10" rx="2" fill="var(--color-brand-accent)" />
        </>
      )}
      {name === 'backup' && (
        <>
          <path d="M60 14 86 24v20c0 16-11 26-26 32-15-6-26-16-26-32V24l26-10Z" fill="var(--color-brand)" />
          <rect x="49" y="43" width="22" height="16" rx="3" fill="var(--color-brand-accent)" />
          <path d="M53 43v-6a7 7 0 0 1 14 0v6" stroke="var(--color-brand-accent)" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {name === 'install' && (
        <>
          <rect x="40" y="12" width="40" height="66" rx="7" fill="var(--color-surface)" stroke="var(--color-brand)" strokeWidth="2.5" />
          <rect x="48" y="24" width="24" height="24" rx="5" fill="var(--color-brand)" />
          <circle cx="60" cy="36" r="6" fill="var(--color-brand-accent)" />
          <path d="M60 54v12M54 61l6 6 6-6" stroke="var(--color-brand)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}
