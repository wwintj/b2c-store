import type { ProductLocalizationDraft } from "@/lib/ai/deepseek-product-localization";

export const productLocalizationErrorCodes = [
  "AUTH_REQUIRED",
  "FORBIDDEN",
  "AI_DISABLED",
  "API_KEY_MISSING",
  "API_KEY_DECRYPT_FAILED",
  "INVALID_SETTINGS",
  "PROVIDER_NETWORK_ERROR",
  "PROVIDER_TIMEOUT",
  "PROVIDER_HTTP_ERROR",
  "PROVIDER_EMPTY_RESPONSE",
  "PROVIDER_INVALID_JSON",
  "PROVIDER_INVALID_SCHEMA",
  "SERVER_ACTION_FAILED",
  "UNKNOWN_ERROR"
] as const;

export type ProductLocalizationErrorCode = typeof productLocalizationErrorCodes[number];

export type ProductLocalizationGenerationResult =
  | { ok: true; requestId: string; draft: ProductLocalizationDraft }
  | { ok: false; requestId: string; code: ProductLocalizationErrorCode; error: string };

export type ProductLocalizationConnectionResult =
  | { ok: true; requestId: string; message: string }
  | { ok: false; requestId: string; code: ProductLocalizationErrorCode; error: string };

export class ProductLocalizationError extends Error {
  readonly code: ProductLocalizationErrorCode;
  readonly stage: string;
  readonly httpStatus?: number;

  constructor({
    code,
    message,
    stage,
    httpStatus
  }: {
    code: ProductLocalizationErrorCode;
    message: string;
    stage: string;
    httpStatus?: number;
  }) {
    super(message);
    this.name = "ProductLocalizationError";
    this.code = code;
    this.stage = stage;
    this.httpStatus = httpStatus;
  }
}

export function normalizeProductLocalizationRequestId(value: unknown) {
  const requestId = typeof value === "string" ? value.trim() : "";
  return /^[a-zA-Z0-9_-]{8,80}$/.test(requestId) ? requestId : null;
}

export function asProductLocalizationError(error: unknown) {
  if (error instanceof ProductLocalizationError) return error;
  return new ProductLocalizationError({
    code: "UNKNOWN_ERROR",
    message: "AI 本地化生成发生未知错误，请稍后重试。",
    stage: "unknown"
  });
}
