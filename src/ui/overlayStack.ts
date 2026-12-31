export interface HistoryLike {
  readonly state: unknown;
  pushState: (data: unknown, unused: string) => void;
  back: () => void;
}

interface OverlayEntry {
  id: string;
  onClose: () => void;
}

const OVERLAY_STATE_KEY = 'moneyDiaryOverlay';

function readOverlayId(state: unknown): string | null {
  if (typeof state !== 'object' || state === null) {
    return null;
  }
  const value = (state as Record<string, unknown>)[OVERLAY_STATE_KEY];
  return typeof value === 'string' ? value : null;
}

export function shouldNavigateBack(historyState: unknown): boolean {
  if (typeof historyState !== 'object' || historyState === null) {
    return false;
  }
  const idx = (historyState as Record<string, unknown>).idx;
  return typeof idx === 'number' && idx > 0;
}

export class OverlayBackController {
  private readonly stack: OverlayEntry[] = [];
  private readonly history: HistoryLike;
  private counter = 0;
  private programmaticPops = 0;

  constructor(history: HistoryLike) {
    this.history = history;
  }

  get depth(): number {
    return this.stack.length;
  }

  open(onClose: () => void): string {
    this.counter += 1;
    const id = `overlay-${this.counter}`;
    const baseState =
      typeof this.history.state === 'object' && this.history.state !== null
        ? (this.history.state as Record<string, unknown>)
        : {};

    this.stack.push({ id, onClose });
    this.history.pushState({ ...baseState, [OVERLAY_STATE_KEY]: id }, '');
    return id;
  }

  handlePopState(): boolean {
    if (this.programmaticPops > 0) {
      this.programmaticPops -= 1;
      return false;
    }

    const top = this.stack.pop();
    if (!top) {
      return false;
    }
    top.onClose();
    return true;
  }

  dismiss(id: string): void {
    const index = this.stack.findIndex((entry) => entry.id === id);
    if (index === -1) {
      return;
    }

    const isTop = index === this.stack.length - 1;
    this.stack.splice(index, 1);

    if (isTop && readOverlayId(this.history.state) === id) {
      this.programmaticPops += 1;
      this.history.back();
    }
  }

  consume(id: string): void {
    const index = this.stack.findIndex((entry) => entry.id === id);
    if (index !== -1) {
      this.stack.splice(index, 1);
    }
  }

  consumeTop(): boolean {
    if (this.stack.length === 0) {
      return false;
    }
    this.stack.pop();
    return true;
  }
}

let sharedController: OverlayBackController | null = null;

export function getOverlayBackController(): OverlayBackController | null {
  if (typeof window === 'undefined') {
    return null;
  }
  if (!sharedController) {
    sharedController = new OverlayBackController(window.history);
    window.addEventListener('popstate', () => {
      sharedController?.handlePopState();
    });
  }
  return sharedController;
}
