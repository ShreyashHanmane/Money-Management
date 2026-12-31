import { Icon } from './Icon';

export interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) {
    return null;
  }

  return (
    <div className="toast" role="status" aria-live="polite">
      <div className="toast-content">
        <Icon name="check" size={20} />
        <span>{message}</span>
      </div>
    </div>
  );
}
