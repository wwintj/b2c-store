import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/security/secret-crypto";

export type DeepSeekModel = "deepseek-v4-flash" | "deepseek-v4-pro";

export type AiLocalizationSettings = {
  deepseek: {
    enabled: boolean;
    apiKey: string;
    apiKeyPreview: string;
    model: DeepSeekModel;
    baseUrl: string;
    glossary: string;
    updatedAt: string;
  };
};

export type PublicAiLocalizationSettings = Omit<AiLocalizationSettings, "deepseek"> & {
  deepseek: Omit<AiLocalizationSettings["deepseek"], "apiKey"> & {
    hasApiKey: boolean;
  };
};

export const defaultAiLocalizationSettings: AiLocalizationSettings = {
  deepseek: {
    enabled: false,
    apiKey: "",
    apiKeyPreview: "",
    model: "deepseek-v4-flash",
    baseUrl: "https://api.deepseek.com",
    glossary: "",
    updatedAt: ""
  }
};

export function isDeepSeekModel(value: unknown): value is DeepSeekModel {
  return value === "deepseek-v4-flash" || value === "deepseek-v4-pro";
}

export function maskDeepSeekApiKey(value: string) {
  const text = value.trim();
  if (!text) return "";
  if (text.length <= 8) return `${text.slice(0, 2)}****`;
  return `${text.slice(0, 3)}****${text.slice(-4)}`;
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readBoolean(value: unknown, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

function readSecret(record: Record<string, unknown>, key: string) {
  const value = readString(record[key]);
  if (!value) return "";

  try {
    return decryptSecret(value);
  } catch {
    return "";
  }
}

function readSecretStrict(record: Record<string, unknown>, key: string) {
  const value = readString(record[key]);
  if (!value) return "";
  try {
    return decryptSecret(value);
  } catch {
    throw new AiLocalizationSettingsError("API_KEY_DECRYPT_FAILED");
  }
}

export class AiLocalizationSettingsError extends Error {
  constructor(readonly reason: "SETTINGS_READ_FAILED" | "API_KEY_DECRYPT_FAILED" | "INVALID_SETTINGS") {
    super(reason);
    this.name = "AiLocalizationSettingsError";
  }
}

function normalizeAiLocalizationSettings(value: Prisma.JsonValue | undefined): AiLocalizationSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultAiLocalizationSettings;
  }

  const record = value as Record<string, unknown>;
  const deepseek = typeof record.deepseek === "object" && record.deepseek && !Array.isArray(record.deepseek)
    ? record.deepseek as Record<string, unknown>
    : {};
  const apiKey = readSecret(deepseek, "apiKeyEncrypted") || readSecret(deepseek, "apiKey");

  return {
    deepseek: {
      enabled: readBoolean(deepseek.enabled, defaultAiLocalizationSettings.deepseek.enabled),
      apiKey,
      apiKeyPreview: readString(deepseek.apiKeyPreview) || maskDeepSeekApiKey(apiKey),
      model: isDeepSeekModel(deepseek.model) ? deepseek.model : defaultAiLocalizationSettings.deepseek.model,
      baseUrl: readString(deepseek.baseUrl) || defaultAiLocalizationSettings.deepseek.baseUrl,
      glossary: readString(deepseek.glossary),
      updatedAt: readString(deepseek.updatedAt)
    }
  };
}

function normalizeAiLocalizationSettingsStrict(value: Prisma.JsonValue | undefined): AiLocalizationSettings {
  if (value === undefined) return defaultAiLocalizationSettings;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AiLocalizationSettingsError("INVALID_SETTINGS");
  }

  const record = value as Record<string, unknown>;
  if (record.deepseek !== undefined && (!record.deepseek || typeof record.deepseek !== "object" || Array.isArray(record.deepseek))) {
    throw new AiLocalizationSettingsError("INVALID_SETTINGS");
  }
  const deepseek = (record.deepseek ?? {}) as Record<string, unknown>;
  if (deepseek.model !== undefined && !isDeepSeekModel(deepseek.model)) {
    throw new AiLocalizationSettingsError("INVALID_SETTINGS");
  }

  const baseUrl = readString(deepseek.baseUrl) || defaultAiLocalizationSettings.deepseek.baseUrl;
  try {
    const parsed = new URL(baseUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("invalid_protocol");
    }
  } catch {
    throw new AiLocalizationSettingsError("INVALID_SETTINGS");
  }

  const apiKey = readSecretStrict(deepseek, "apiKeyEncrypted") || readSecretStrict(deepseek, "apiKey");
  return {
    deepseek: {
      enabled: readBoolean(deepseek.enabled, defaultAiLocalizationSettings.deepseek.enabled),
      apiKey,
      apiKeyPreview: readString(deepseek.apiKeyPreview) || maskDeepSeekApiKey(apiKey),
      model: isDeepSeekModel(deepseek.model) ? deepseek.model : defaultAiLocalizationSettings.deepseek.model,
      baseUrl,
      glossary: readString(deepseek.glossary),
      updatedAt: readString(deepseek.updatedAt)
    }
  };
}

export function toPublicAiLocalizationSettings(settings: AiLocalizationSettings): PublicAiLocalizationSettings {
  const { apiKey, ...deepseek } = settings.deepseek;
  return {
    deepseek: {
      ...deepseek,
      apiKeyPreview: deepseek.apiKeyPreview || maskDeepSeekApiKey(apiKey),
      hasApiKey: Boolean(apiKey)
    }
  };
}

export async function getAiLocalizationSettings() {
  noStore();

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "ai_provider_settings" }
    });

    return normalizeAiLocalizationSettings(setting?.value);
  } catch {
    return defaultAiLocalizationSettings;
  }
}

export async function getAiLocalizationSettingsStrict() {
  noStore();

  let setting: { value: Prisma.JsonValue } | null;
  try {
    setting = await prisma.systemSetting.findUnique({
      where: { key: "ai_provider_settings" },
      select: { value: true }
    });
  } catch {
    throw new AiLocalizationSettingsError("SETTINGS_READ_FAILED");
  }

  return normalizeAiLocalizationSettingsStrict(setting?.value);
}
