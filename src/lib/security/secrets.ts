import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

const prefix = "enc:v1:";

function appEncryptionKey() {
  return process.env.APP_ENCRYPTION_KEY?.trim() || "";
}

function legacyEncryptionSecrets() {
  return [process.env.AUTH_SECRET, process.env.NEXTAUTH_SECRET]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value));
}

function keyFromConfiguredValue(value: string) {
  if (/^[a-f0-9]{64}$/i.test(value)) {
    return Buffer.from(value, "hex");
  }

  const base64 = Buffer.from(value, "base64");
  if (base64.length === 32) {
    return base64;
  }

  const utf8 = Buffer.from(value, "utf8");
  if (utf8.length === 32) {
    return utf8;
  }

  throw new Error("invalid_encryption_key");
}

function appKey() {
  const value = appEncryptionKey();
  if (!value) {
    throw new Error("missing_encryption_key");
  }

  return keyFromConfiguredValue(value);
}

function legacyKeys() {
  return legacyEncryptionSecrets().map((value) => createHash("sha256").update(value).digest());
}

function decryptWithKey(value: string, key: Buffer) {
  const payload = Buffer.from(value.slice(prefix.length), "base64url");
  const iv = payload.subarray(0, 12);
  const tag = payload.subarray(12, 28);
  const encrypted = payload.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

export function isEncryptedSecret(value: unknown): value is string {
  return typeof value === "string" && value.trim().startsWith(prefix);
}

export function hasUsableEncryptionKey() {
  try {
    appKey();
    return true;
  } catch {
    return false;
  }
}

export const canEncryptSecrets = hasUsableEncryptionKey;

export function encryptSecret(value: string) {
  const text = value.trim();
  if (!text) return "";
  if (isEncryptedSecret(text)) return text;

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", appKey(), iv);
  const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${prefix}${Buffer.concat([iv, tag, encrypted]).toString("base64url")}`;
}

export function decryptSecret(value: string) {
  const text = value.trim();
  if (!text) return "";
  if (!isEncryptedSecret(text)) return text;

  const keys: Buffer[] = [];
  try {
    keys.push(appKey());
  } catch {
    // If APP_ENCRYPTION_KEY is missing or invalid, legacy ciphertext may still be recoverable.
  }
  keys.push(...legacyKeys());

  for (const key of keys) {
    try {
      return decryptWithKey(text, key);
    } catch {
      // Try the next compatible key candidate.
    }
  }

  if (!appEncryptionKey() && !legacyKeys().length) {
    throw new Error("missing_encryption_key");
  }

  throw new Error("decrypt_secret_failed");
}

export function tryDecryptSecret(value: string | null | undefined) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  return decryptSecret(text);
}

export function maskSecret(value: string | null | undefined) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  return "••••••••••••••••";
}
