"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";
import {
  getAiLocalizationSettings,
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
  await requireSuperAdmin("/admin/seo/ai-localization");

  const current = await getAiLocalizationSettings();
  const apiKey = finalSecret(
    readString(formData.get("deepseekApiKey")),
    current.deepseek.apiKey,
    readBoolean(formData, "clearDeepseekApiKey")
  );
  const modelInput = readString(formData.get("model"));
  const baseUrl = normalizeBaseUrl(readString(formData.get("baseUrl")));

  if (!baseUrl) {
    return { ok: false, error: "Base URL 必須是 http:// 或 https:// 開頭的有效 URL。" };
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

  revalidatePath("/admin/seo/ai-localization");
  revalidatePath("/admin/blog/posts/new");
  revalidatePath("/admin/blog/posts/[id]/edit", "page");

  await writeAuditLog({
    action: "update_ai_localization_settings",
    entityType: "settings",
    entityId: "ai_provider_settings",
    entityLabel: "AI Localization",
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
