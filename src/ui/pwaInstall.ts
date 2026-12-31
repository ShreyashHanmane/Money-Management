export interface BeforeInstallPromptEventLike {
  preventDefault: () => void;
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallMode = 'installed' | 'prompt' | 'ios' | 'manual';

export interface InstallSnapshot {
  mode: InstallMode;
}

export function isIosDevice(userAgent: string): boolean {
  return /iphone|ipad|ipod/i.test(userAgent);
}

export function isStandaloneDisplay(
  matchStandalone: boolean,
  navigatorStandalone: boolean,
): boolean {
  return matchStandalone || navigatorStandalone;
}

export class PwaInstallController {
  private deferredPrompt: BeforeInstallPromptEventLike | null = null;
  private installed: boolean;
  private readonly isIos: boolean;
  private readonly listeners = new Set<(snapshot: InstallSnapshot) => void>();

  constructor(options: { installed: boolean; isIos: boolean }) {
    this.installed = options.installed;
    this.isIos = options.isIos;
  }

  getSnapshot(): InstallSnapshot {
    if (this.installed) {
      return { mode: 'installed' };
    }
    if (this.deferredPrompt) {
      return { mode: 'prompt' };
    }
    if (this.isIos) {
      return { mode: 'ios' };
    }
    return { mode: 'manual' };
  }

  subscribe(listener: (snapshot: InstallSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  handleBeforeInstallPrompt(event: BeforeInstallPromptEventLike): void {
    event.preventDefault();
    this.deferredPrompt = event;
    this.emit();
  }

  handleAppInstalled(): void {
    this.installed = true;
    this.deferredPrompt = null;
    this.emit();
  }

  async triggerInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    if (!this.deferredPrompt) {
      return 'unavailable';
    }

    const promptEvent = this.deferredPrompt;
    this.deferredPrompt = null;
    this.emit();

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === 'accepted') {
        this.installed = true;
        this.emit();
      }
      return choice.outcome;
    } catch {
      return 'dismissed';
    }
  }
}

let sharedInstallController: PwaInstallController | null = null;

function readInitialInstalled(): boolean {
  try {
    const matchStandalone =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches;
    const nav = navigator as Navigator & { standalone?: boolean };
    return isStandaloneDisplay(matchStandalone, Boolean(nav.standalone));
  } catch {
    return false;
  }
}

export function getPwaInstallController(): PwaInstallController | null {
  if (typeof window === 'undefined') {
    return null;
  }

  if (!sharedInstallController) {
    const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    sharedInstallController = new PwaInstallController({
      installed: readInitialInstalled(),
      isIos: isIosDevice(userAgent),
    });

    window.addEventListener('beforeinstallprompt', (event) => {
      sharedInstallController?.handleBeforeInstallPrompt(
        event as unknown as BeforeInstallPromptEventLike,
      );
    });

    window.addEventListener('appinstalled', () => {
      sharedInstallController?.handleAppInstalled();
    });
  }

  return sharedInstallController;
}
