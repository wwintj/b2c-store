"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { checkSuperAdminAccess, requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { createProductLocalizationTrace } from "@/lib/ai/product-localization-diagnostics";
import { testDeepSeekProductLocalizationConnection } from "@/lib/ai/deepseek-product-localization";
import {
  asProductLocalizationError,
  normalizeProductLocalizationRequestId,
  ProductLocalizationError,
  type ProductLocalizationConnectionResult
} from "@/lib/ai/product-localization-result";
import { prisma } from "@/lib/prisma";
import {
  AiLocalizationSettingsError,
  getAiLocalizationSettings,
  getAiLocalizationSettingsStrict,
  isDeepSeekModel,
  maskDeepSeekApiKey,
  type AiLocalizationSettings
} from "@/lib/settings/ai-localization-settings";
import { canEncryptSecrets, encryptSecret } from "@/lib/security/secret-crypto";

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function readBoolean(formData: FormData, key: string) {
  return readString(formData.get(key)) === "true";
}

function normalizeBaseUrl(value: string) {
  const text = value.trim().replace(/\/+$/, "");
  if (!text) return "https://api.deepseek.com";

  try {
    const url = new URL(text);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return "";
    }
    return url.toString().replace(/\/+$/, "");
  } catch {
    return "";
  }
}

function finalSecret(newValue: string, currentValue: string, clear: boolean) {
  if (clear) return "";
  return newValue || currentValue;
}

function encryptedOrEmpty(value: string) {
  return value ? encryptSecret(value) : "";
}

function connectionSettingsFailure(error: AiLocalizationSettingsError) {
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
      : "AI 设置格式无效，请重新保存 AI 内容生成设置。",
    stage: "settings"
  });
}

function serializeSettings(settings: AiLocalizationSettings) {
  return {
    deepseek: {
      enabled: settings.deepseek.enabled,
      apiKeyEncrypted: encryptedOrEmpty(settings.deepseek.apiKey),
      apiKeyPreview: settings.deepseek.apiKey ? maskDeepSeekApiKey(settings.deepseek.apiKey) : "",
      model: settings.deepseek.model,
      baseUrl: settings.deepseek.baseUrl,
      glossary: settings.deepseek.glossary,
      updatedAt: settings.deepseek.updatedAt
    }
  };
}

export async function saveAiLocalizationSettings(formData: FormData) {
  await requireSuperAdmin("/admin/settings/ai-content");

  const current = await getAiLocalizationSettings();
  const apiKey = finalSecret(
    readString(formData.get("deepseekApiKey")),
    current.deepseek.apiKey,
    readBoolean(formData, "clearDeepseekApiKey")
  );
  const modelInput = readString(formData.get("model"));
  const baseUrl = normalizeBaseUrl(readString(formData.get("baseUrl")));

  if (!baseUrl) {
    return { ok: false, error: "Base URL 必须是 http:// 或 https:// 开头的有效 URL。" };
  }

  if (apiKey && !canEncryptSecrets()) {
    return { ok: false, error: "缺少 APP_ENCRYPTION_KEY，无法安全保存 DeepSeek API Key。" };
  }

  const settings: AiLocalizationSettings = {
    deepseek: {
      enabled: readBoolean(formData, "enabled"),
      apiKey,
      apiKeyPreview: apiKey ? maskDeepSeekApiKey(apiKey) : "",
      model: isDeepSeekModel(modelInput) ? modelInput : "deepseek-v4-flash",
      baseUrl,
      glossary: readString(formData.get("glossary")).slice(0, 8000),
      updatedAt: new Date().toISOString()
    }
  };

  await prisma.systemSetting.upsert({
    where: { key: "ai_provider_settings" },
    update: {
      value: serializeSettings(settings),
      description: "Controls DeepSeek AI localization settings for Blog drafts."
    },
    create: {
      key: "ai_provider_settings",
      value: serializeSettings(settings),
      description: "Controls DeepSeek AI localization settings for Blog drafts."
    }
  });

  revalidatePath("/admin/settings");
  revalidatePath("/admin/settings/ai-content");
  revalidatePath("/admin/blog/posts/new");
  revalidatePath("/admin/blog/posts/[id]/edit", "page");
  revalidatePath("/admin/marketing/email-subscription");

  await writeAuditLog({
    action: "update_ai_localization_settings",
    entityType: "settings",
    entityId: "ai_provider_settings",
    entityLabel: "AI 内容生成设置",
    after: {
      enabled: settings.deepseek.enabled,
      hasApiKey: Boolean(settings.deepseek.apiKey),
      model: settings.deepseek.model,
      baseUrl: settings.deepseek.baseUrl,
      glossaryLength: settings.deepseek.glossary.length
    }
  });

  return { ok: true };
}

export async function testAiLocalizationConnection(formData: FormData): Promise<ProductLocalizationConnectionResult> {
  const requestId = normalizeProductLocalizationRequestId(formData.get("clientRequestId")) ?? randomUUID();
  const trace = createProductLocalizationTrace(requestId);
  trace.stage("start", { operation: "connection_test" });

  try {
    trace.stage("auth:start");
    const access = await checkSuperAdminAccess();
    if (!access.ok) {
      throw new ProductLocalizationError({
        code: access.reason === "FORBIDDEN" ? "FORBIDDEN" : "AUTH_REQUIRED",
        message: access.reason === "AUTH_REQUIRED" || access.reason === "SESSION_EXPIRED"
          ? "登录状态已失效，请刷新页面并重新登录。"
          : "当前账号没有测试 AI 连接的权限。",
        stage: "auth"
      });
    }
    trace.stage("auth:done");

    trace.stage("settings:start");
    let settings;
    try {
      settings = await getAiLocalizationSettingsStrict();
    } catch (error) {
      if (error instanceof AiLocalizationSettingsError) throw connectionSettingsFailure(error);
      throw error;
    }
    trace.stage("settings:done", {
      enabled: settings.deepseek.enabled,
      hasApiKey: Boolean(settings.deepseek.apiKey),
      model: settings.deepseek.model
    });

    await testDeepSeekProductLocalizationConnection(settings, { trace });
    trace.stage("response:ready", { ok: true, operation: "connection_test" });
    return {
      ok: true,
      requestId,
      message: "DeepSeek 连接测试成功，当前模型可以正常响应。"
    };
  } catch (error) {
    const failure = asProductLocalizationError(error);
    trace.error(`${failure.stage}:error`, failure, { operation: "connection_test" });
    trace.stage("response:ready", { ok: false, errorCode: failure.code, operation: "connection_test" });
    return { ok: false, requestId, code: failure.code, error: failure.message };
  }
}
