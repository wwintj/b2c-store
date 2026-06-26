export function parseGoogleSearchConsoleVerificationCode(value: string) {
  const input = value.trim();
  if (!input) return "";

  const contentMatch = input.match(/\bcontent\s*=\s*["']([^"']+)["']/i);
  if (contentMatch?.[1]) {
    return contentMatch[1].trim();
  }

  return input;
}

export function isValidGa4MeasurementId(value: string) {
  return /^G-[A-Z0-9-]+$/i.test(value.trim());
}

export function normalizeGa4MeasurementId(value: string) {
  return value.trim().toUpperCase();
}
