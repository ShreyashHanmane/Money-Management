import { Icon } from './Icon';

export interface ReminderStripProps {
  message: string;
  onClick: () => void;
}

export function ReminderStrip({ message, onClick }: ReminderStripProps) {
  return (
    <button type="button" className="reminder-strip" onClick={onClick}>
      <Icon name="warning" size={20} />
      <span className="reminder-strip-text">{message}</span>
    </button>
  );
}
