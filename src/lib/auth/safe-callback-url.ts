import { isLocale } from "@/i18n/routing";

type SafeCallbackOptions = {
  allowAdmin: boolean;
  fallbackUrl: string;
};

const callbackOrigin = "https://internal-callback.invalid";
const unsafeProtocolPattern = /^[a-z][a-z\d+.-]*:/i;
const encodedControlPattern = /%(?:0[0-9a-f]|1[0-9a-f]|7f)/i;

function decodeForSafetyCheck(value: string) {
  let decoded = value;

  for (let index = 0; index < 3; index += 1) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch {
      return null;
    }
  }

  return decoded;
}

function isAdminPath(pathname: string) {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] === "admin") return true;
  return Boolean(segments[0] && isLocale(segments[0]) && segments[1] === "admin");
}

function sanitizeInternalPath(candidate: string, allowAdmin: boolean) {
  const trimmed = candidate.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    unsafeProtocolPattern.test(trimmed) ||
    encodedControlPattern.test(trimmed)
  ) {
    return null;
  }

  const decoded = decodeForSafetyCheck(trimmed);
  if (
    decoded === null ||
    !decoded.startsWith("/") ||
    decoded.startsWith("//") ||
    decoded.includes("\\") ||
    unsafeProtocolPattern.test(decoded) ||
    /[\u0000-\u001f\u007f]/.test(decoded)
  ) {
    return null;
  }

  try {
    const parsed = new URL(trimmed, callbackOrigin);
    if (parsed.origin !== callbackOrigin) return null;
    if (!allowAdmin && isAdminPath(parsed.pathname)) return null;

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function getSafeInternalCallbackUrl(
  candidate: string | null | undefined,
  options: SafeCallbackOptions
) {
  const fallback = sanitizeInternalPath(options.fallbackUrl, options.allowAdmin);
  if (!fallback) {
    throw new Error("The configured callback fallback must be a safe internal path.");
  }

  if (!candidate) return fallback;
  return sanitizeInternalPath(candidate, options.allowAdmin) ?? fallback;
}

export function isAdminCallbackUrl(candidate: string | null | undefined) {
  if (!candidate) return false;
  const safe = sanitizeInternalPath(candidate, true);
  if (!safe) return false;
  return isAdminPath(new URL(safe, callbackOrigin).pathname);
}
