import { useEffect, useId, type ReactNode } from 'react';
import { useOverlayBack } from '../useOverlayBack';
import { Icon } from './Icon';

export interface BottomSheetProps {
  open: boolean;
  title: string;
  closeLabel: string;
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function BottomSheet({
  open,
  title,
  closeLabel,
  busy = false,
  onClose,
  children,
}: BottomSheetProps) {
  const titleId = useId();

  useOverlayBack(open, onClose);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, busy, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="sheet-backdrop"
      onClick={() => {
        if (!busy) {
          onClose();
        }
      }}
    >
      <div
        className="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-header">
          <h2 id={titleId} className="sheet-title">
            {title}
          </h2>
          <button
            type="button"
            className="sheet-close-btn"
            aria-label={closeLabel}
            disabled={busy}
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}
