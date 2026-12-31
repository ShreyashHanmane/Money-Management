import {
  BACKUP_APP_ID,
  BACKUP_FORMAT_VERSION,
  buildBackupFileName,
  formatLocalIsoTimestamp,
  MAX_PBKDF2_ITERATIONS,
  MIN_PBKDF2_ITERATIONS,
  parseBackupEnvelope,
  validateBackupData,
  verifyPlainBackup,
  type BackupData,
  type BackupErrorCode,
  type EncryptedBackupEnvelope,
} from './format';

export const PBKDF2_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const GCM_TAG_MIN_BYTES = 16;
const AES_KEY_BITS = 256;
const BASE64_CHUNK_SIZE = 0x8000;

export type CryptoErrorCode =
  | BackupErrorCode
  | 'EMPTY_PASSWORD'
  | 'PASSWORD_REQUIRED'
  | 'WRONG_PASSWORD'
  | 'CRYPTO_ERROR';

export type CryptoResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: CryptoErrorCode };

function toArrayBufferBytes(source: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(new ArrayBuffer(source.byteLength));
  copy.set(source);
  return copy;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += BASE64_CHUNK_SIZE) {
    const chunk = bytes.subarray(i, i + BASE64_CHUNK_SIZE);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const binary = atob(value);
    const bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function deriveAesKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  usage: 'encrypt' | 'decrypt',
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: AES_KEY_BITS },
    false,
    [usage],
  );
}

export async function encryptBackupData(
  data: BackupData,
  password: string,
  now: Date | number = Date.now(),
  iterations: number = PBKDF2_ITERATIONS,
): Promise<CryptoResult<{ fileName: string; content: string; envelope: EncryptedBackupEnvelope }>> {
  if (password.length === 0) {
    return { ok: false, error: 'EMPTY_PASSWORD' };
  }

  if (
    !Number.isSafeInteger(iterations) ||
    iterations < MIN_PBKDF2_ITERATIONS ||
    iterations > MAX_PBKDF2_ITERATIONS
  ) {
    return { ok: false, error: 'CRYPTO_ERROR' };
  }

  const validated = validateBackupData(data);
  if (!validated.ok) {
    return validated;
  }

  try {
    const salt = toArrayBufferBytes(crypto.getRandomValues(new Uint8Array(SALT_BYTES)));
    const iv = toArrayBufferBytes(crypto.getRandomValues(new Uint8Array(IV_BYTES)));
    const key = await deriveAesKey(password, salt, iterations, 'encrypt');
    const plaintext = new TextEncoder().encode(JSON.stringify(validated.data));
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);

    const envelope: EncryptedBackupEnvelope = {
      app: BACKUP_APP_ID,
      formatVersion: BACKUP_FORMAT_VERSION,
      createdAt: formatLocalIsoTimestamp(now),
      encrypted: true,
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      iterations,
      payload: bytesToBase64(new Uint8Array(ciphertext)),
    };

    return {
      ok: true,
      data: {
        fileName: buildBackupFileName(now),
        content: JSON.stringify(envelope, null, 2),
        envelope,
      },
    };
  } catch {
    return { ok: false, error: 'CRYPTO_ERROR' };
  }
}

export async function decryptBackupEnvelope(
  envelope: EncryptedBackupEnvelope,
  password: string,
): Promise<CryptoResult<BackupData>> {
  if (password.length === 0) {
    return { ok: false, error: 'EMPTY_PASSWORD' };
  }

  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const payload = base64ToBytes(envelope.payload);

  if (
    !salt ||
    salt.byteLength !== SALT_BYTES ||
    !iv ||
    iv.byteLength !== IV_BYTES ||
    !payload ||
    payload.byteLength < GCM_TAG_MIN_BYTES
  ) {
    return { ok: false, error: 'BAD_FILE' };
  }

  let plaintextBuffer: ArrayBuffer;
  try {
    const key = await deriveAesKey(password, salt, envelope.iterations, 'decrypt');
    plaintextBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, payload);
  } catch {
    return { ok: false, error: 'WRONG_PASSWORD' };
  }

  let parsed: unknown;
  try {
    const text = new TextDecoder().decode(plaintextBuffer);
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'INVALID_DATA' };
  }

  return validateBackupData(parsed);
}

export interface UnlockedBackup {
  createdAt: string;
  formatVersion: number;
  encrypted: boolean;
  data: BackupData;
}

export async function unlockBackupFile(
  rawText: string,
  password?: string,
): Promise<CryptoResult<UnlockedBackup>> {
  const parsed = parseBackupEnvelope(rawText);
  if (!parsed.ok) {
    return parsed;
  }

  if (!parsed.data.encrypted) {
    const verified = await verifyPlainBackup(rawText);
    if (!verified.ok) {
      return verified;
    }
    return {
      ok: true,
      data: {
        createdAt: verified.data.createdAt,
        formatVersion: verified.data.formatVersion,
        encrypted: false,
        data: verified.data.data,
      },
    };
  }

  if (!password) {
    return { ok: false, error: 'PASSWORD_REQUIRED' };
  }

  const decrypted = await decryptBackupEnvelope(parsed.data, password);
  if (!decrypted.ok) {
    return decrypted;
  }

  return {
    ok: true,
    data: {
      createdAt: parsed.data.createdAt,
      formatVersion: parsed.data.formatVersion,
      encrypted: true,
      data: decrypted.data,
    },
  };
}
