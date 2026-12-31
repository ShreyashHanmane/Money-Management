export interface EmptyStateProps {
  message: string;
  showIllustration?: boolean;
}

function NotebookIllustration() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 180 135"
      width="180"
      height="135"
      fill="none"
      aria-hidden="true"
      className="empty-state-img"
    >
      {/* Subtle ground shadow */}
      <ellipse cx="90" cy="116" rx="64" ry="8" fill="var(--color-divider)" />

      {/* Open notebook left & right pages */}
      <path
        d="M28 32C28 28.7 30.7 26 34 26H82C86.4 26 90 29.6 90 34V104C90 100.7 87.3 98 84 98H34C30.7 98 28 95.3 28 92V32Z"
        fill="var(--color-surface)"
        stroke="var(--color-brand)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M152 32C152 28.7 149.3 26 146 26H98C93.6 26 90 29.6 90 34V104C90 100.7 92.7 98 96 98H146C149.3 98 152 95.3 152 92V32Z"
        fill="var(--color-surface)"
        stroke="var(--color-brand)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Ruled ink lines */}
      <path
        d="M42 46H78M42 60H78M42 74H68M102 46H138M102 60H138M102 74H126"
        stroke="var(--color-divider)"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Brass coins */}
      <circle
        cx="134"
        cy="95"
        r="12"
        fill="var(--color-brand-accent)"
        stroke="var(--color-brand)"
        strokeWidth="2"
      />
      <circle cx="134" cy="95" r="7" stroke="var(--color-brand)" strokeWidth="1.5" />
      <circle
        cx="116"
        cy="104"
        r="10"
        fill="var(--color-brand-accent)"
        stroke="var(--color-brand)"
        strokeWidth="2"
      />

      {/* Pen */}
      <g transform="rotate(-32 58 64)">
        <rect
          x="32"
          y="58"
          width="52"
          height="10"
          rx="3"
          fill="var(--color-brand)"
        />
        <polygon points="84,58 96,63 84,68" fill="var(--color-brand-accent)" />
        <rect x="38" y="61" width="12" height="4" rx="1" fill="var(--color-brand-accent)" />
      </g>
    </svg>
  );
}

export function EmptyState({ message, showIllustration = true }: EmptyStateProps) {
  return (
    <div className="empty-state">
      {showIllustration && <NotebookIllustration />}
      <p className="empty-state-text">{message}</p>
    </div>
  );
}
