export type StoragePersistenceStatus =
  | 'granted'
  | 'denied'
  | 'unsupported'
  | 'error';

export type StorageCheckStatus =
  | 'granted'
  | 'not-granted'
  | 'unsupported'
  | 'error';

export interface StorageManagerLike {
  persisted?: () => Promise<boolean>;
  persist?: () => Promise<boolean>;
}

function getDefaultStorageManager(): StorageManagerLike | null {
  try {
    if (typeof navigator === 'undefined' || !('storage' in navigator)) {
      return null;
    }
    return navigator.storage ?? null;
  } catch {
    return null;
  }
}

export async function getStoragePersistenceStatus(
  storageManager: StorageManagerLike | null = getDefaultStorageManager(),
): Promise<StorageCheckStatus> {
  if (!storageManager || typeof storageManager.persisted !== 'function') {
    return 'unsupported';
  }

  try {
    const alreadyGranted = await storageManager.persisted();
    return alreadyGranted ? 'granted' : 'not-granted';
  } catch {
    return 'error';
  }
}

export async function requestPersistentStorage(
  storageManager: StorageManagerLike | null = getDefaultStorageManager(),
): Promise<StoragePersistenceStatus> {
  if (!storageManager) {
    return 'unsupported';
  }

  try {
    if (typeof storageManager.persisted === 'function') {
      const alreadyGranted = await storageManager.persisted();
      if (alreadyGranted) {
        return 'granted';
      }
    }

    if (typeof storageManager.persist !== 'function') {
      return 'unsupported';
    }

    const granted = await storageManager.persist();
    return granted ? 'granted' : 'denied';
  } catch {
    return 'error';
  }
}
