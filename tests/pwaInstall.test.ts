import { describe, expect, it, vi } from 'vitest';
import {
  isIosDevice,
  isStandaloneDisplay,
  PwaInstallController,
  type BeforeInstallPromptEventLike,
} from '../src/ui/pwaInstall';

describe('PWA install detection and prompt flow', () => {
  it('detects iOS devices and standalone installed state', () => {
    expect(isIosDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe(true);
    expect(isIosDevice('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)')).toBe(true);
    expect(isIosDevice('Mozilla/5.0 (Linux; Android 14; Pixel 8)')).toBe(false);
    expect(isIosDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe(false);

    expect(isStandaloneDisplay(true, false)).toBe(true);
    expect(isStandaloneDisplay(false, true)).toBe(true);
    expect(isStandaloneDisplay(false, false)).toBe(false);
  });

  it('captures beforeinstallprompt, triggers prompt, and marks installed on accept', async () => {
    const controller = new PwaInstallController({ installed: false, isIos: false });
    expect(controller.getSnapshot()).toEqual({ mode: 'manual' });

    const seen: string[] = [];
    controller.subscribe((snap) => seen.push(snap.mode));

    const promptEvent: BeforeInstallPromptEventLike = {
      preventDefault: vi.fn(),
      prompt: vi.fn(async () => undefined),
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    };

    controller.handleBeforeInstallPrompt(promptEvent);
    expect(promptEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(controller.getSnapshot()).toEqual({ mode: 'prompt' });

    const outcome = await controller.triggerInstall();
    expect(outcome).toBe('accepted');
    expect(promptEvent.prompt).toHaveBeenCalledTimes(1);
    expect(controller.getSnapshot()).toEqual({ mode: 'installed' });
    expect(seen).toContain('prompt');
    expect(seen[seen.length - 1]).toBe('installed');
  });

  it('returns to fallback hint when prompt is dismissed and detects ios/appinstalled', async () => {
    const ios = new PwaInstallController({ installed: false, isIos: true });
    expect(ios.getSnapshot()).toEqual({ mode: 'ios' });
    expect(await ios.triggerInstall()).toBe('unavailable');

    ios.handleAppInstalled();
    expect(ios.getSnapshot()).toEqual({ mode: 'installed' });

    const android = new PwaInstallController({ installed: false, isIos: false });
    const dismissedEvent: BeforeInstallPromptEventLike = {
      preventDefault: vi.fn(),
      prompt: vi.fn(async () => undefined),
      userChoice: Promise.resolve({ outcome: 'dismissed' }),
    };
    android.handleBeforeInstallPrompt(dismissedEvent);
    expect(await android.triggerInstall()).toBe('dismissed');
    expect(android.getSnapshot()).toEqual({ mode: 'manual' });
  });
});
