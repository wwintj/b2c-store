import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";

export const searchEngineSubmissionSettingKey = "search_engine_submission_settings";

export type IndexNowSubmissionResult = {
  submittedAt: string;
  urls: string[];
  success: boolean;
  status: number;
  message: string;
};

export type SearchEngineSubmissionSettings = {
  verification: {
    bing: string;
    yandex: string;
    baidu: string;
  };
  indexNow: {
    enabled: boolean;
    key: string;
    autoGenerateKey: boolean;
    lastSubmittedAt: string;
    lastSubmission: IndexNowSubmissionResult | null;
  };
};

export const defaultSearchEngineSubmissionSettings: SearchEngineSubmissionSettings = {
  verification: {
    bing: "",
    yandex: "",
    baidu: ""
  },
  indexNow: {
    enabled: false,
    key: "",
    autoGenerateKey: true,
    lastSubmittedAt: "",
    lastSubmission: null
  }
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function boolean(value: unknown, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

export function parseVerificationContent(value: string) {
  const input = value.trim();
  if (!input) return "";

  const contentMatch = input.match(/\bcontent\s*=\s*["']([^"']+)["']/i);
  if (contentMatch?.[1]) {
    return contentMatch[1].trim();
  }

  return input.replace(/[<>"']/g, "").trim();
}

export function normalizeIndexNowKey(value: string) {
  return value.trim();
}

export function isValidIndexNowKey(value: string) {
  return /^[A-Za-z0-9_-]{32,64}$/.test(value);
}

function normalizeLastSubmission(value: unknown): IndexNowSubmissionResult | null {
  const source = record(value);
  const submittedAt = text(source.submittedAt);
  const urls = Array.isArray(source.urls)
    ? source.urls.filter((item): item is string => typeof item === "string").slice(0, 20)
    : [];
  if (!submittedAt && !urls.length) {
    return null;
  }

  return {
    submittedAt,
    urls,
    success: boolean(source.success),
    status: Number.isInteger(Number(source.status)) ? Number(source.status) : 0,
    message: text(source.message).slice(0, 500)
  };
}

export function normalizeSearchEngineSubmissionSettings(value: unknown): SearchEngineSubmissionSettings {
  const source = record(value);
  const verification = record(source.verification);
  const indexNow = record(source.indexNow);
  const key = normalizeIndexNowKey(text(indexNow.key));

  return {
    verification: {
      bing: parseVerificationContent(text(verification.bing)),
      yandex: parseVerificationContent(text(verification.yandex)),
      baidu: parseVerificationContent(text(verification.baidu))
    },
    indexNow: {
      enabled: boolean(indexNow.enabled, defaultSearchEngineSubmissionSettings.indexNow.enabled),
      key: isValidIndexNowKey(key) ? key : "",
      autoGenerateKey: boolean(indexNow.autoGenerateKey, defaultSearchEngineSubmissionSettings.indexNow.autoGenerateKey),
      lastSubmittedAt: text(indexNow.lastSubmittedAt),
      lastSubmission: normalizeLastSubmission(indexNow.lastSubmission)
    }
  };
}

export async function getSearchEngineSubmissionSettings() {
  noStore();
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: searchEngineSubmissionSettingKey },
      select: { value: true }
    });
    return normalizeSearchEngineSubmissionSettings(setting?.value);
  } catch {
    return defaultSearchEngineSubmissionSettings;
  }
}

export async function saveSearchEngineSubmissionSettings(settings: SearchEngineSubmissionSettings) {
  await prisma.systemSetting.upsert({
    where: { key: searchEngineSubmissionSettingKey },
    update: {
      value: settings,
      description: "Controls search engine verification meta tags and IndexNow manual submissions."
    },
    create: {
      key: searchEngineSubmissionSettingKey,
      value: settings,
      description: "Controls search engine verification meta tags and IndexNow manual submissions."
    }
  });
}

export async function getIndexNowKeyForPath(pathname: string) {
  const settings = await getSearchEngineSubmissionSettings();
  const keyPath = settings.indexNow.key ? `/${settings.indexNow.key}.txt` : "";
  return settings.indexNow.enabled && keyPath && pathname === keyPath ? settings.indexNow.key : "";
}
