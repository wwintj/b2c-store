export const passwordPolicy = {
  minLength: 12,
  maxLength: 128,
  weakPasswords: new Set([
    "password",
    "password123",
    "12345678",
    "123456789",
    "qwerty123",
    "admin123",
    "letmein",
    "welcome"
  ])
} as const;

export type PasswordPolicyError =
  | "password_too_short"
  | "password_too_long"
  | "password_blank"
  | "password_weak";

export function validatePasswordPolicy(password: string): PasswordPolicyError | null {
  if (!password.trim()) return "password_blank";
  if (passwordPolicy.weakPasswords.has(password.trim().toLowerCase())) return "password_weak";
  if (password.length < passwordPolicy.minLength) return "password_too_short";
  if (password.length > passwordPolicy.maxLength) return "password_too_long";
  return null;
}
