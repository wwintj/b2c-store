import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import type { FetchTextResult } from "@/lib/admin/seo-live-check-rules";

type LookupAddress = { address: string };

export type SeoLiveFetchDependencies = {
  fetchImpl?: typeof fetch;
  lookupImpl?: (hostname: string) => Promise<LookupAddress[]>;
  timeoutMs?: number;
  maxTextBytes?: number;
  maxRedirects?: number;
};

const redirectStatuses = new Set([301, 302, 303, 307, 308]);
const defaultTimeoutMs = 8000;
const defaultMaxTextBytes = 2 * 1024 * 1024;
const defaultMaxRedirects = 5;

function isPrivateIpv4(address: string) {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return true;
  const [first, second] = parts;
  return first === 0
    || first === 10
    || first === 127
    || (first === 100 && second >= 64 && second <= 127)
    || (first === 169 && second === 254)
    || (first === 172 && second >= 16 && second <= 31)
    || (first === 192 && (second === 0 || second === 168))
    || (first === 198 && (second === 18 || second === 19))
    || first >= 224;
}

export function isNonPublicIpAddress(address: string) {
  const normalized = address.trim().toLowerCase().split("%")[0];
  const version = isIP(normalized);
  if (version === 4) return isPrivateIpv4(normalized);
  if (version !== 6) return true;
  if (normalized === "::" || normalized === "::1") return true;
  if (normalized.startsWith("::ffff:")) return isPrivateIpv4(normalized.slice(7));
  return normalized.startsWith("fc")
    || normalized.startsWith("fd")
    || /^fe[89ab]/.test(normalized)
    || normalized.startsWith("ff")
    || normalized.startsWith("2001:db8:");
}

async function defaultLookup(hostname: string) {
  return lookup(hostname, { all: true, verbatim: true });
}

function abortError() {
  return new DOMException("The operation was aborted.", "AbortError");
}

function isAbortError(error: unknown) {
  return error instanceof Error && error.name === "AbortError";
}

async function waitForWithAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) throw abortError();

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(abortError());
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      }
    );
  });
}

async function validateTarget(
  value: string,
  siteUrl: URL,
  lookupImpl: NonNullable<SeoLiveFetchDependencies["lookupImpl"]>,
  signal: AbortSignal
) {
  let target: URL;
  try {
    target = new URL(value);
  } catch {
    return { ok: false as const, reason: "invalid" as const };
  }
  if (!["http:", "https:"].includes(target.protocol) || target.username || target.password) {
    return { ok: false as const, reason: "unsafe" as const };
  }
  if (target.origin !== siteUrl.origin) {
    return { ok: false as const, reason: "cross-origin" as const };
  }
  const hostname = target.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (hostname === "localhost" || hostname.endsWith(".localhost")) {
    return { ok: false as const, reason: "unsafe" as const };
  }

  try {
    const addresses = isIP(hostname)
      ? [{ address: hostname }]
      : await waitForWithAbort(lookupImpl(hostname), signal);
    if (!addresses.length || addresses.some(({ address }) => isNonPublicIpAddress(address))) {
      return { ok: false as const, reason: "unsafe" as const };
    }
  } catch (error) {
    if (isAbortError(error)) throw error;
    return { ok: false as const, reason: "unsafe" as const };
  }

  return { ok: true as const, target };
}

function safeFailure(initialUrl: string, durationMs: number, error: string, status?: number): FetchTextResult {
  return { ok: false, url: initialUrl, requestedUrl: initialUrl, status, error, durationMs };
}

async function readLimitedText(response: Response, maxTextBytes: number, signal: AbortSignal) {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let text = "";

  while (totalBytes < maxTextBytes) {
    const { done, value } = await waitForWithAbort(reader.read(), signal);
    if (done) break;
    const remaining = maxTextBytes - totalBytes;
    const chunk = value.byteLength > remaining ? value.subarray(0, remaining) : value;
    totalBytes += chunk.byteLength;
    text += decoder.decode(chunk, { stream: true });
    if (totalBytes >= maxTextBytes) {
      await waitForWithAbort(reader.cancel(), signal);
      break;
    }
  }

  return text + decoder.decode();
}

function redirectError(reason: "invalid" | "unsafe" | "cross-origin") {
  if (reason === "cross-origin") return "重定向目标不属于当前站点，已停止访问。";
  if (reason === "unsafe") return "重定向目标不是安全的公开地址，已停止访问。";
  return "重定向地址无效，已停止访问。";
}

export async function fetchSeoLiveText(
  requestedUrl: string,
  siteUrl: string,
  dependencies: SeoLiveFetchDependencies = {}
): Promise<FetchTextResult> {
  const startedAt = Date.now();
  const fetchImpl = dependencies.fetchImpl ?? globalThis.fetch;
  const lookupImpl = dependencies.lookupImpl ?? defaultLookup;
  const timeoutMs = dependencies.timeoutMs ?? defaultTimeoutMs;
  const maxTextBytes = dependencies.maxTextBytes ?? defaultMaxTextBytes;
  const maxRedirects = dependencies.maxRedirects ?? defaultMaxRedirects;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  let initialUrl = "";

  try {
    let site: URL;
    try {
      site = new URL(siteUrl);
    } catch {
      return safeFailure("", Date.now() - startedAt, "Site URL 无效，已停止访问。");
    }

    const initial = await validateTarget(requestedUrl, site, lookupImpl, controller.signal);
    if (!initial.ok) {
      return safeFailure("", Date.now() - startedAt, "请求地址不是安全的当前站点公开地址，已停止访问。");
    }

    initialUrl = initial.target.toString();
    let currentTarget = initial.target;
    let redirectCount = 0;

    while (true) {
      const response = await waitForWithAbort(
        fetchImpl(currentTarget, {
          cache: "no-store",
          redirect: "manual",
          signal: controller.signal,
          headers: {
            "user-agent": "B2C-Store-SEO-Live-Checks/1.0",
            accept: "text/html,text/plain,application/xml,text/xml,*/*;q=0.8"
          }
        }),
        controller.signal
      );

      if (redirectStatuses.has(response.status)) {
        if (response.body) await waitForWithAbort(response.body.cancel(), controller.signal);
        if (redirectCount >= maxRedirects) {
          return safeFailure(initialUrl, Date.now() - startedAt, "重定向次数过多，已停止访问。", response.status);
        }
        const location = response.headers.get("location");
        if (!location) {
          return safeFailure(initialUrl, Date.now() - startedAt, "重定向响应缺少 Location，已停止访问。", response.status);
        }

        let redirectUrl: string;
        try {
          redirectUrl = new URL(location, response.url || currentTarget.toString()).toString();
        } catch {
          return safeFailure(initialUrl, Date.now() - startedAt, "重定向地址无效，已停止访问。", response.status);
        }
        const redirectTarget = await validateTarget(redirectUrl, site, lookupImpl, controller.signal);
        if (!redirectTarget.ok) {
          return safeFailure(initialUrl, Date.now() - startedAt, redirectError(redirectTarget.reason), response.status);
        }
        currentTarget = redirectTarget.target;
        redirectCount += 1;
        continue;
      }

      const text = await readLimitedText(response, maxTextBytes, controller.signal);
      return {
        ok: response.ok,
        requestedUrl: initialUrl,
        url: currentTarget.toString(),
        status: response.status,
        text,
        durationMs: Date.now() - startedAt
      };
    }
  } catch (error) {
    const aborted = controller.signal.aborted || isAbortError(error);
    return safeFailure(initialUrl, Date.now() - startedAt, aborted ? "请求超时。" : "请求失败。");
  } finally {
    clearTimeout(timeout);
  }
}
