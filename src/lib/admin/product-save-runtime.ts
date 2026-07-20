export class ProductSaveTimeoutError extends Error {
  readonly code = "PRODUCT_SAVE_TIMEOUT";

  constructor(
    readonly stage: string,
    readonly timeoutMs: number
  ) {
    super(`Product save stage timed out: ${stage}`);
    this.name = "ProductSaveTimeoutError";
  }
}

type TraceError = {
  name: string;
  code: string;
};

function safeLogValue(value: unknown, fallback: string) {
  if (typeof value !== "string" || !value) return fallback;
  return value.replace(/[^a-zA-Z0-9_.:-]/g, "_").slice(0, 80);
}

function safeLogFields(fields: Record<string, string | number | boolean>) {
  return Object.entries(fields)
    .map(([key, value]) => `${safeLogValue(key, "field")}=${safeLogValue(String(value), "unknown")}`)
    .join(" ");
}

export function productSaveErrorDetails(error: unknown): TraceError {
  if (!error || typeof error !== "object") {
    return { name: "UnknownError", code: "unknown_error" };
  }

  const candidate = error as { name?: unknown; code?: unknown };
  return {
    name: safeLogValue(candidate.name, "UnknownError"),
    code: safeLogValue(candidate.code, "unknown_error")
  };
}

export function createProductSaveTrace({
  requestId,
  productId,
  intent
}: {
  requestId: string;
  productId?: string;
  intent: string;
}) {
  const startedAt = Date.now();
  const prefix = `[product-action] request=${safeLogValue(requestId, "unknown")} product=${safeLogValue(productId, "new")} intent=${safeLogValue(intent, "save")}`;

  function line(stage: string) {
    return `${prefix} stage=${safeLogValue(stage, "unknown")} elapsedMs=${Date.now() - startedAt}`;
  }

  return {
    stage(stage: string) {
      console.info(line(stage));
    },
    event(stage: string, fields: Record<string, string | number | boolean>) {
      const details = safeLogFields(fields);
      console.info(`${line(stage)}${details ? ` ${details}` : ""}`);
    },
    warn(stage: string, error?: unknown) {
      const details = error ? productSaveErrorDetails(error) : null;
      console.warn(`${line(stage)}${details ? ` errorName=${details.name} errorCode=${details.code}` : ""}`);
    },
    error(stage: string, error: unknown) {
      const details = productSaveErrorDetails(error);
      console.error(`${line(stage)} errorName=${details.name} errorCode=${details.code}`);
    }
  };
}

export function normalizeProductActionRequestId(value: unknown) {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return /^[a-zA-Z0-9_-]{8,80}$/.test(normalized) ? normalized : null;
}

export async function withProductSaveTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  stage: string,
  options?: { slowMs?: number; onSlow?: () => void }
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let slowTimer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ProductSaveTimeoutError(stage, timeoutMs)), timeoutMs);
  });
  if (options?.slowMs && options.onSlow) {
    slowTimer = setTimeout(options.onSlow, options.slowMs);
  }

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
    if (slowTimer) clearTimeout(slowTimer);
  }
}
