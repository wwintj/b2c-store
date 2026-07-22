"use server";

import { randomUUID } from "crypto";
import { after } from "next/server";
import { routing, type Locale } from "@/i18n/routing";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { checkSuperAdminAccess } from "@/lib/auth/guards";
import {
  generateDeepSeekProductLocalization,
  type ProductLocalizationInput
} from "@/lib/ai/deepseek-product-localization";
import { createProductLocalizationTrace } from "@/lib/ai/product-localization-diagnostics";
import {
  asProductLocalizationError,
  normalizeProductLocalizationRequestId,
  ProductLocalizationError,
  type ProductLocalizationGenerationResult
} from "@/lib/ai/product-localization-result";
import {
  AiLocalizationSettingsError,
  getAiLocalizationSettingsStrict
} from "@/lib/settings/ai-localization-settings";

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function readLocale(value: string): Locale | null {
  return routing.locales.includes(value as Locale) ? value as Locale : null;
}

function readProductType(value: string) {
  return ["PHYSICAL", "DIGITAL", "SERVICE"].includes(value) ? value : "PHYSICAL";
}

function settingsFailure(error: AiLocalizationSettingsError) {
  if (error.reason === "API_KEY_DECRYPT_FAILED") {
    return new ProductLocalizationError({
      code: "API_KEY_DECRYPT_FAILED",
      message: "DeepSeek API Key 无法读取，请重新保存 API Key。",
      stage: "settings"
    });
  }
  return new ProductLocalizationError({
    code: "INVALID_SETTINGS",
    message: error.reason === "SETTINGS_READ_FAILED"
      ? "AI 设置读取失败，请检查数据库连接后重试。"
      : "AI 设置格式无效，请重新保存 AI Localization 设置。",
    stage: "settings"
  });
}

function scheduleAudit({
  trace,
  actor,
  input,
  model
}: {
  trace: ReturnType<typeof createProductLocalizationTrace>;
  actor: { id?: string | null; email?: string | null; role?: string | null };
  input: ProductLocalizationInput;
  model: string;
}) {
  const task = async () => {
    const written = await writeAuditLog({
      action: "generate_product_ai_localization",
      entityType: "product",
      entityId: "draft",
      entityLabel: "AI localization draft",
      actor,
      after: {
        requestId: trace.requestId,
        sourceLocale: input.sourceLocale,
        productType: input.productType,
        model,
        hasSourceShortDescription: Boolean(input.source.shortDescription),
        hasSourceDescription: Boolean(input.source.description)
      }
    });
    if (written) trace.stage("post-response:audit:done");
    else trace.warn("post-response:audit:error", { errorCode: "audit_write_failed" });
  };

  try {
    after(task);
  } catch (error) {
    trace.error("post-response:audit:schedule:error", error);
    void task().catch((taskError: unknown) => trace.error("post-response:audit:error", taskError));
  }
}

export async function generateProductLocalizationDraft(formData: FormData): Promise<ProductLocalizationGenerationResult> {
  const requestId = normalizeProductLocalizationRequestId(formData.get("clientRequestId")) ?? randomUUID();
  const trace = createProductLocalizationTrace(requestId);
  trace.stage("start");

  try {
    trace.stage("auth:start");
    const access = await checkSuperAdminAccess();
    if (!access.ok) {
      throw new ProductLocalizationError({
        code: access.reason === "FORBIDDEN" ? "FORBIDDEN" : "AUTH_REQUIRED",
        message: access.reason === "AUTH_REQUIRED" || access.reason === "SESSION_EXPIRED"
          ? "登录状态已失效，请刷新页面并重新登录。"
          : "当前账号没有产品 AI 本地化权限。",
        stage: "auth"
      });
    }
    trace.stage("auth:done");

    const sourceLocale = readLocale(readString(formData.get("sourceLocale")));
    if (!sourceLocale) {
      throw new ProductLocalizationError({
        code: "SERVER_ACTION_FAILED",
        message: "请选择有效的源语言。",
        stage: "input"
      });
    }

    const input: ProductLocalizationInput = {
      sourceLocale,
      productType: readProductType(readString(formData.get("productType"))),
      source: {
        name: readString(formData.get("sourceName")),
        shortDescription: readString(formData.get("sourceShortDescription")),
        description: readString(formData.get("sourceDescription"))
      }
    };
    if (!input.source.name) {
      throw new ProductLocalizationError({
        code: "SERVER_ACTION_FAILED",
        message: "请先填写源产品标题。",
        stage: "input"
      });
    }

    trace.stage("settings:start");
    let settings;
    try {
      settings = await getAiLocalizationSettingsStrict();
    } catch (error) {
      if (error instanceof AiLocalizationSettingsError) throw settingsFailure(error);
      throw error;
    }
    let providerHost = "invalid";
    try {
      providerHost = new URL(settings.deepseek.baseUrl).hostname;
    } catch {
      // Provider validation returns the actionable structured error.
    }
    trace.stage("settings:done", {
      enabled: settings.deepseek.enabled,
      hasApiKey: Boolean(settings.deepseek.apiKey),
      model: settings.deepseek.model,
      host: providerHost
    });

    const draft = await generateDeepSeekProductLocalization(settings, input, { trace });
    trace.stage("response:ready", { ok: true });
    scheduleAudit({
      trace,
      actor: {
        id: access.session.user.id,
        email: access.session.user.email,
        role: access.session.user.role
      },
      input,
      model: settings.deepseek.model
    });
    return { ok: true, requestId, draft };
  } catch (error) {
    const failure = asProductLocalizationError(error);
    trace.error(`${failure.stage}:error`, failure);
    trace.stage("response:ready", { ok: false, errorCode: failure.code });
    return {
      ok: false,
      requestId,
      code: failure.code,
      error: failure.message
    };
  }
}
