import { useEffect, useId, useRef } from 'react';
import { useOverlayBack } from '../useOverlayBack';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  confirmVariant?: 'danger' | 'brand';
  confirmIcon?: IconName;
  pending?: boolean;
  pendingLabel?: string;
  skipBackPopRef?: { current: boolean };
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  confirmVariant = 'danger',
  confirmIcon,
  pending = false,
  pendingLabel,
  skipBackPopRef,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const messageId = useId();
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useOverlayBack(open, onCancel, skipBackPopRef);

  useEffect(() => {
    if (!open) {
      return;
    }

    // Default focus on Cancel so accidental Enter does not destroy data.
    cancelRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !pending) {
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }
    }

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, pending, onCancel]);

  if (!open) {
    return null;
  }

  const resolvedConfirmIcon =
    confirmIcon ?? (confirmVariant === 'danger' ? 'delete' : undefined);

  return (
    <div
      className="dialog-backdrop"
      onClick={() => {
        if (!pending) {
          onCancel();
        }
      }}
    >
      <div
        className="dialog-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={message ? messageId : undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id={titleId} className="dialog-title">
          {title}
        </h2>
        {message && (
          <p id={messageId} className="dialog-message">
            {message}
          </p>
        )}
        <div className="dialog-actions">
          <button
            ref={cancelRef}
            type="button"
            className="dialog-btn dialog-btn-cancel"
            disabled={pending}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`dialog-btn ${confirmVariant === 'danger' ? 'dialog-btn-danger' : 'dialog-btn-brand'}`}
            disabled={pending}
            aria-busy={pending || undefined}
            onClick={onConfirm}
          >
            {resolvedConfirmIcon && <Icon name={resolvedConfirmIcon} size={20} />}
            <span>{pending && pendingLabel ? pendingLabel : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
