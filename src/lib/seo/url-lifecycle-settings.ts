import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  defaultUrlLifecycleSettings,
  normalizeLifecyclePath,
  urlLifecycleActions,
  urlLifecycleStatusCodes,
  type UrlLifecycleAction,
  type UrlLifecycleRule,
  type UrlLifecycleSettings
} from "@/lib/seo/url-lifecycle-types";

export const urlLifecycleSettingKey = "seo_url_lifecycle_settings";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function boolean(value: unknown, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

function isAction(value: unknown): value is UrlLifecycleAction {
  return typeof value === "string" && urlLifecycleActions.includes(value as UrlLifecycleAction);
}

function normalizeRule(value: unknown): UrlLifecycleRule | null {
  const source = asRecord(value);
  const action = isAction(source.action) ? source.action : null;
  const sourcePath = normalizeLifecyclePath(text(source.sourcePath));
  if (!action || !sourcePath) {
    return null;
  }

  const targetPath = normalizeLifecyclePath(text(source.targetPath));
  const now = new Date().toISOString();
  return {
    id: text(source.id) || crypto.randomUUID(),
    enabled: boolean(source.enabled, true),
    sourcePath,
    action,
    targetPath,
    statusCode: urlLifecycleStatusCodes[action],
    note: text(source.note).slice(0, 500),
    createdAt: text(source.createdAt) || now,
    updatedAt: text(source.updatedAt) || now
  };
}

export function normalizeUrlLifecycleSettings(value: unknown): UrlLifecycleSettings {
  const source = asRecord(value);
  const rules = Array.isArray(source.rules)
    ? source.rules.map(normalizeRule).filter((rule): rule is UrlLifecycleRule => Boolean(rule))
    : [];

  return { rules };
}

export async function getUrlLifecycleSettings() {
  noStore();
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: urlLifecycleSettingKey },
      select: { value: true }
    });
    return normalizeUrlLifecycleSettings(setting?.value);
  } catch {
    return defaultUrlLifecycleSettings;
  }
}

export async function saveUrlLifecycleSettings(settings: UrlLifecycleSettings) {
  await prisma.systemSetting.upsert({
    where: { key: urlLifecycleSettingKey },
    update: {
      value: settings,
      description: "SEO URL lifecycle redirect and deleted URL rules."
    },
    create: {
      key: urlLifecycleSettingKey,
      value: settings,
      description: "SEO URL lifecycle redirect and deleted URL rules."
    }
  });
}

export async function findEnabledUrlLifecycleRule(pathname: string) {
  const normalizedPath = normalizeLifecyclePath(pathname);
  if (!normalizedPath) {
    return null;
  }

  const settings = await getUrlLifecycleSettings();
  return settings.rules.find((rule) => rule.enabled && rule.sourcePath === normalizedPath) || null;
}
