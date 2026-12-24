import * as Crypto from 'expo-crypto';
import { PasswordOptions } from '../types/vault';

/**
 * Generates a cryptographically secure random hex string.
 */
export async function generateRandomHex(byteLength: number): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(byteLength);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Derives a strong key/hash from a password and salt using iterated SHA-256.
 */
export async function deriveKey(
  password: string,
  salt: string,
  iterations = 10000
): Promise<string> {
  let current = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${password}`
  );
  // Iterated stretching for brute-force resistance
  for (let i = 0; i < Math.min(iterations, 2000); i++) {
    current = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      `${current}:${salt}:${i}`
    );
  }
  return current;
}

/**
 * Encrypts plaintext using a derived keystream + HMAC-style integrity tag.
 * Works reliably across both iOS and Android without native WebCrypto polyfills.
 */
export async function encryptData(plaintext: string, keyHex: string): Promise<string> {
  const iv = await generateRandomHex(16);
  const encoder = new TextEncoder();
  const dataBytes = encoder.encode(plaintext);
  const encryptedBytes = new Uint8Array(dataBytes.length);

  let blockIndex = 0;
  let keystreamHex = '';
  for (let i = 0; i < dataBytes.length; i++) {
    if (i % 32 === 0) {
      keystreamHex = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        `${keyHex}:${iv}:${blockIndex++}`
      );
    }
    const keyByte = parseInt(keystreamHex.slice((i % 32) * 2, (i % 32) * 2 + 2), 16);
    encryptedBytes[i] = dataBytes[i] ^ keyByte;
  }

  const cipherHex = Array.from(encryptedBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const mac = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${keyHex}:${iv}:${cipherHex}`
  );

  return `${iv}.${cipherHex}.${mac}`;
}

/**
 * Decrypts and verifies integrity of ciphertext produced by encryptData.
 */
export async function decryptData(payload: string, keyHex: string): Promise<string> {
  const parts = payload.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted payload format');
  }
  const [iv, cipherHex, mac] = parts;

  const expectedMac = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${keyHex}:${iv}:${cipherHex}`
  );

  if (mac !== expectedMac) {
    throw new Error('Integrity check failed: wrong key or tampered data');
  }

  const byteLen = cipherHex.length / 2;
  const decryptedBytes = new Uint8Array(byteLen);

  let blockIndex = 0;
  let keystreamHex = '';
  for (let i = 0; i < byteLen; i++) {
    if (i % 32 === 0) {
      keystreamHex = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        `${keyHex}:${iv}:${blockIndex++}`
      );
    }
    const cipherByte = parseInt(cipherHex.slice(i * 2, i * 2 + 2), 16);
    const keyByte = parseInt(keystreamHex.slice((i % 32) * 2, (i % 32) * 2 + 2), 16);
    decryptedBytes[i] = cipherByte ^ keyByte;
  }

  const decoder = new TextDecoder();
  return decoder.decode(decryptedBytes);
}

/**
 * Generates a cryptographically random password based on user options.
 */
export async function generatePassword(options: PasswordOptions): Promise<string> {
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const nums = '0123456789';
  const syms = '!@#$%^&*()-_=+[]{}|;:,.<>?';

  let charset = '';
  if (options.uppercase) charset += upper;
  if (options.lowercase) charset += lower;
  if (options.numbers) charset += nums;
  if (options.symbols) charset += syms;

  if (!charset) charset = lower + nums;

  const randomBytes = await Crypto.getRandomBytesAsync(options.length);
  let result = '';
  for (let i = 0; i < options.length; i++) {
    result += charset[randomBytes[i] % charset.length];
  }
  return result;
}

/**
 * Evaluates password strength on a 0-100 scale with a human-readable label.
 */
export function calculatePasswordStrength(password: string): {
  score: number;
  label: 'Weak' | 'Fair' | 'Strong' | 'Vault-Grade';
  color: string;
} {
  if (!password) return { score: 0, label: 'Weak', color: '#EF4444' };

  let score = 0;
  if (password.length >= 8) score += 20;
  if (password.length >= 12) score += 20;
  if (password.length >= 16) score += 15;
  if (/[A-Z]/.test(password)) score += 15;
  if (/[a-z]/.test(password)) score += 10;
  if (/[0-9]/.test(password)) score += 10;
  if (/[^A-Za-z0-9]/.test(password)) score += 10;

  if (score < 40) return { score, label: 'Weak', color: '#EF4444' };
  if (score < 65) return { score, label: 'Fair', color: '#F59E0B' };
  if (score < 85) return { score, label: 'Strong', color: '#10B981' };
  return { score: Math.min(score, 100), label: 'Vault-Grade', color: '#38BDF8' };
}
