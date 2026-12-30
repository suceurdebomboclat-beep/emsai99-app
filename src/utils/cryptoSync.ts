// Client-side AES-256-GCM encryption for secure cross-device cloud sync & backups

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: 120_000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export interface EncryptedBundle {
  v: 1;
  alg: 'AES-256-GCM';
  salt: string;
  iv: string;
  ct: string;
}

export async function encryptPayload(payload: unknown, passphrase: string): Promise<EncryptedBundle> {
  if (!passphrase || passphrase.trim().length < 4) {
    throw new Error('Choisis une phrase secrète d’au moins 4 caractères.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase.trim(), salt);
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return {
    v: 1,
    alg: 'AES-256-GCM',
    salt: toBase64(salt),
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(cipher)),
  };
}

export async function decryptPayload<T = unknown>(
  bundle: EncryptedBundle,
  passphrase: string
): Promise<T> {
  if (!bundle || bundle.v !== 1 || bundle.alg !== 'AES-256-GCM') {
    throw new Error('Format de sauvegarde chiffrée invalide.');
  }
  if (!passphrase || passphrase.trim().length < 4) {
    throw new Error('Saisis la phrase secrète utilisée lors de la sauvegarde.');
  }
  const salt = fromBase64(bundle.salt);
  const iv = fromBase64(bundle.iv);
  const ct = fromBase64(bundle.ct);
  const key = await deriveAesKey(passphrase.trim(), salt);
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as unknown as BufferSource },
      key,
      ct as unknown as BufferSource
    );
    return JSON.parse(new TextDecoder().decode(plain)) as T;
  } catch {
    throw new Error('Phrase secrète incorrecte ou données corrompues.');
  }
}
