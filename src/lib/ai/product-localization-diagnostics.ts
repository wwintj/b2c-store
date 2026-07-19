import "server-only";

import { ProductLocalizationError } from "@/lib/ai/product-localization-result";

type SafeLogValue = string | number | boolean | undefined;
type SafeLogMetadata = Record<string, SafeLogValue>;

function errorIdentity(error: unknown) {
  if (error instanceof ProductLocalizationError) {
    return {
      errorName: error.name,
      errorCode: error.code,
      ...(error.httpStatus ? { httpStatus: error.httpStatus } : {})
    };
  }
  const candidate = error && typeof error === "object"
    ? error as { name?: unknown; code?: unknown }
    : null;
  return {
    errorName: typeof candidate?.name === "string" ? candidate.name : "UnknownError",
    errorCode: typeof candidate?.code === "string" ? candidate.code : "unknown_error"
  };
}

export function createProductLocalizationTrace(requestId: string) {
  const startedAt = Date.now();
  const prefix = (stage: string) => `[product-ai-localization] request=${requestId} stage=${stage} elapsedMs=${Date.now() - startedAt}`;

  return {
    requestId,
    stage(stage: string, metadata: SafeLogMetadata = {}) {
      console.info(prefix(stage), metadata);
    },
    warn(stage: string, metadata: SafeLogMetadata = {}) {
      console.warn(prefix(stage), metadata);
    },
    error(stage: string, error: unknown, metadata: SafeLogMetadata = {}) {
      console.error(prefix(stage), { ...metadata, ...errorIdentity(error) });
    }
  };
}

export type ProductLocalizationTrace = ReturnType<typeof createProductLocalizationTrace>;
