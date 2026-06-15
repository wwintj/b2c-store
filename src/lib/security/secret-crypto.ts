import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

const prefix = "enc:v1:";

function encryptionSecret() {
  return process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "";
}

export function canEncryptSecrets() {
  return Boolean(encryptionSecret());
}

function key() {
  const secret = encryptionSecret();
  if (!secret) {
    throw new Error("missing_secret_key");
  }

  return createHash("sha256").update(secret).digest();
}

export function encryptSecret(value: string) {
  const text = value.trim();
  if (!text) return "";

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${prefix}${Buffer.concat([iv, tag, encrypted]).toString("base64url")}`;
}

export function decryptSecret(value: string) {
  const text = value.trim();
  if (!text) return "";
  if (!text.startsWith(prefix)) return text;

  const payload = Buffer.from(text.slice(prefix.length), "base64url");
  const iv = payload.subarray(0, 12);
  const tag = payload.subarray(12, 28);
  const encrypted = payload.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}
