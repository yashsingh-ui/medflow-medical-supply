
// Browser-native salted PBKDF2 password hashing via Web Crypto API
// NOTE: Client-side hashing protects against casual inspection of IndexedDB.
// For production multi-device deployment, migrate auth to a backend (e.g., Supabase Auth).

const ITERATIONS = 100_000;
const KEY_LENGTH = 256;

const bytesToHex = (bytes: Uint8Array): string =>
  Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

const hexToBytes = (hex: string): Uint8Array => {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
};

export const hashPassword = async (password: string, existingSaltHex?: string): Promise<{ hash: string; salt: string }> => {
  const encoder = new TextEncoder();
  const saltBytes = existingSaltHex
    ? hexToBytes(existingSaltHex)
    : crypto.getRandomValues(new Uint8Array(16));

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    KEY_LENGTH
  );

  return {
    hash: bytesToHex(new Uint8Array(derivedBits)),
    salt: bytesToHex(saltBytes),
  };
};

export const verifyPassword = async (
  password: string,
  saltHex: string,
  expectedHashHex: string
): Promise<boolean> => {
  const { hash } = await hashPassword(password, saltHex);
  // Constant-time-ish comparison
  if (hash.length !== expectedHashHex.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) {
    diff |= hash.charCodeAt(i) ^ expectedHashHex.charCodeAt(i);
  }
  return diff === 0;
};
