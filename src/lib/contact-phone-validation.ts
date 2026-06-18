export const chinaPhoneValidationMessageKey = "invalidChinaPhone";

export function isChinaPhoneSelection({
  countryCode,
  countryName
}: {
  countryCode?: string | null;
  countryName?: string | null;
}) {
  const normalizedCode = countryCode?.trim().toUpperCase();
  const normalizedName = countryName?.trim().toLowerCase();

  return (
    normalizedCode === "+86" ||
    normalizedCode === "86" ||
    normalizedCode === "CN" ||
    normalizedName === "china" ||
    normalizedName === "中国"
  );
}

export function normalizeChinaPhoneNumber(value: string) {
  const trimmed = value.trim();

  if (!trimmed || /[^0-9+\s\-()]/.test(trimmed)) {
    return null;
  }

  return trimmed.replace(/[\s\-()]/g, "").replace(/^\+?86/, "");
}

export function isValidChinaPhoneNumber(value: string) {
  const normalized = normalizeChinaPhoneNumber(value);

  if (!normalized || !/^\d+$/.test(normalized)) {
    return false;
  }

  if (normalized.startsWith("1")) {
    return /^1[3-9]\d{9}$/.test(normalized);
  }

  return normalized.length >= 10 && normalized.length <= 12;
}

export function validateContactPhone({
  countryCode,
  countryName,
  phoneNumber
}: {
  countryCode?: string | null;
  countryName?: string | null;
  phoneNumber: string;
}) {
  if (!isChinaPhoneSelection({ countryCode, countryName })) {
    return true;
  }

  return isValidChinaPhoneNumber(phoneNumber);
}
