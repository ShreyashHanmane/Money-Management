import { describe, expect, it, vi } from 'vitest';
import {
  OverlayBackController,
  shouldNavigateBack,
  type HistoryLike,
} from '../src/ui/overlayStack';

function createFakeHistory(initialState: unknown = { idx: 0 }): HistoryLike & {
  entries: unknown[];
  goBackEvents: number;
  simulateBack: () => void;
} {
  const entries: unknown[] = [initialState];
  return {
    entries,
    goBackEvents: 0,
    get state() {
      return entries[entries.length - 1];
    },
    pushState(data) {
      entries.push(data);
    },
    back() {
      if (entries.length > 1) {
        entries.pop();
        this.goBackEvents += 1;
      }
    },
    simulateBack() {
      if (entries.length > 1) {
        entries.pop();
      }
    },
  };
}

describe('overlay back stack and phone back gesture', () => {
  it('closes the open dialog on first back and lets the second back navigate away', () => {
    const history = createFakeHistory({ idx: 1, screen: 'edit' });
    const controller = new OverlayBackController(history);
    const closeDialog = vi.fn();

    controller.open(closeDialog);
    expect(controller.depth).toBe(1);
    expect(history.entries.length).toBe(2);

    // First phone back closes the dialog only
    history.simulateBack();
    expect(controller.handlePopState()).toBe(true);
    expect(closeDialog).toHaveBeenCalledTimes(1);
    expect(controller.depth).toBe(0);
    expect(history.entries.length).toBe(1);

    // Second phone back finds no overlay so the router goes to the earlier screen
    expect(controller.handlePopState()).toBe(false);
    expect(shouldNavigateBack(history.state)).toBe(true);
  });

  it('closes nested overlays strictly last-in first-out', () => {
    const history = createFakeHistory({ idx: 1 });
    const controller = new OverlayBackController(history);
    const order: string[] = [];

    controller.open(() => order.push('sheet'));
    controller.open(() => order.push('dialog'));

    history.simulateBack();
    expect(controller.handlePopState()).toBe(true);
    expect(order).toEqual(['dialog']);

    history.simulateBack();
    expect(controller.handlePopState()).toBe(true);
    expect(order).toEqual(['dialog', 'sheet']);
    expect(controller.depth).toBe(0);
  });

  it('pops the dummy history entry when user clicks Cancel and ignores its popstate', () => {
    const history = createFakeHistory({ idx: 1 });
    const controller = new OverlayBackController(history);
    const closeDialog = vi.fn();

    const id = controller.open(closeDialog);
    controller.dismiss(id);

    expect(controller.depth).toBe(0);
    expect(history.goBackEvents).toBe(1);
    expect(history.entries.length).toBe(1);
    expect(controller.handlePopState()).toBe(false);
    expect(closeDialog).not.toHaveBeenCalled();
  });

  it('consumes overlay without firing back when Delete navigates away', () => {
    const history = createFakeHistory({ idx: 1 });
    const controller = new OverlayBackController(history);
    const closeDialog = vi.fn();

    const id = controller.open(closeDialog);
    expect(controller.consumeTop()).toBe(true);
    controller.consume(id); // idempotent when React cleanup runs afterwards

    expect(controller.depth).toBe(0);
    expect(history.goBackEvents).toBe(0);
    expect(closeDialog).not.toHaveBeenCalled();
  });

  it('checks whether router history has an earlier in-app screen', () => {
    expect(shouldNavigateBack(null)).toBe(false);
    expect(shouldNavigateBack({ idx: 0 })).toBe(false);
    expect(shouldNavigateBack({ idx: 1 })).toBe(true);
    expect(shouldNavigateBack({ idx: 3 })).toBe(true);
  });
});
