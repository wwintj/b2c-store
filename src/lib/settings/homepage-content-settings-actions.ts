"use server";

import { revalidatePath } from "next/cache";
import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { checkSuperAdminAccess } from "@/lib/auth/guards";
import {
  homepageContentFieldLabels,
  homepageContentFieldLimits,
  homepageContentFields,
  homepageSectionKeys,
  type HomepageContentField,
  type HomepageContentLocale,
  type HomepageSectionSettings
} from "@/lib/homepage-content";
import { prisma } from "@/lib/prisma";
import {
  buildHomepageContentStorageValue,
  configuredHomepageContentLocales,
  homepageContentSettingKey,
  normalizeHomepageContentSettings
} from "@/lib/settings/homepage-content-settings";

export type HomepageContentSaveResult =
  | { ok: true; message: string }
  | {
      ok: false;
      message: string;
      locale?: Locale;
      field?: HomepageContentField;
    };

function objectRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function parsePayload(formData: FormData) {
  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("settings") ?? ""));
  } catch {
    return { error: "首页内容提交格式无效，请刷新页面后重试。" } as const;
  }
  const record = objectRecord(raw);
  const sectionsValue = objectRecord(record?.sections);
  const localesValue = objectRecord(record?.locales);
  if (!record || !sectionsValue || !localesValue) {
    return { error: "首页内容提交格式无效，请刷新页面后重试。" } as const;
  }

  const sections = {} as HomepageSectionSettings;
  for (const key of homepageSectionKeys) {
    if (typeof sectionsValue[key] !== "boolean") {
      return { error: `区块显示设置 ${key} 无效。` } as const;
    }
    sections[key] = sectionsValue[key] as boolean;
  }

  const locales = {} as Record<Locale, HomepageContentLocale>;
  for (const locale of routing.locales) {
    const localeValue = objectRecord(localesValue[locale]);
    if (!localeValue) {
      return { error: `缺少 ${locale} 首页内容。`, locale } as const;
    }
    const content = {} as HomepageContentLocale;
    for (const field of homepageContentFields) {
      if (typeof localeValue[field] !== "string") {
        return {
          error: `${locale} 的“${homepageContentFieldLabels[field]}”格式无效。`,
          locale,
          field
        } as const;
      }
      const value = (localeValue[field] as string).trim();
      if (Array.from(value).length > homepageContentFieldLimits[field]) {
        return {
          error: `${locale} 的“${homepageContentFieldLabels[field]}”最多 ${homepageContentFieldLimits[field]} 个字符。`,
          locale,
          field
        } as const;
      }
      content[field] = value;
    }
    locales[locale] = content;
  }

  return { sections, locales } as const;
}

export async function saveHomepageContentSettings(
  formData: FormData
): Promise<HomepageContentSaveResult> {
  const access = await checkSuperAdminAccess();
  if (!access.ok) {
    return {
      ok: false,
      message: access.reason === "FORBIDDEN"
        ? "当前账号没有保存首页内容的权限。"
        : "登录状态已失效，请重新登录。"
    };
  }

  const parsed = parsePayload(formData);
  if ("error" in parsed) {
    return {
      ok: false,
      message: parsed.error ?? "首页内容提交格式无效，请刷新页面后重试。",
      ...("locale" in parsed ? { locale: parsed.locale } : {}),
      ...("field" in parsed ? { field: parsed.field } : {})
    };
  }

  const currentRecord = await prisma.systemSetting.findUnique({
    where: { key: homepageContentSettingKey },
    select: { value: true }
  });
  const current = normalizeHomepageContentSettings(currentRecord?.value);
  const changedLocales = routing.locales.filter((locale) => (
    homepageContentFields.some((field) => current.locales[locale][field] !== parsed.locales[locale][field])
  ));
  const changedFields = Object.fromEntries(
    changedLocales.map((locale) => [
      locale,
      homepageContentFields.filter((field) => current.locales[locale][field] !== parsed.locales[locale][field])
    ])
  );
  const changedSections = homepageSectionKeys.filter((key) => current.sections[key] !== parsed.sections[key]);
  const storageValue = buildHomepageContentStorageValue(
    currentRecord?.value,
    parsed.sections,
    parsed.locales
  );

  await prisma.systemSetting.upsert({
    where: { key: homepageContentSettingKey },
    update: {
      value: storageValue,
      description: "Controls multilingual storefront homepage content and section visibility."
    },
    create: {
      key: homepageContentSettingKey,
      value: storageValue,
      description: "Controls multilingual storefront homepage content and section visibility."
    }
  });

  await writeAuditLog({
    action: "update_homepage_content_settings",
    entityType: "content_settings",
    entityId: homepageContentSettingKey,
    entityLabel: "首页内容",
    metadata: {
      enabledSections: homepageSectionKeys.filter((key) => parsed.sections[key]),
      configuredLocales: configuredHomepageContentLocales(parsed.locales),
      nonEmptyFieldCounts: Object.fromEntries(
        routing.locales.map((locale) => [
          locale,
          homepageContentFields.filter((field) => Boolean(parsed.locales[locale][field])).length
        ])
      ),
      changedLocales,
      changedFields,
      changedSections
    }
  });

  revalidatePath("/admin/content/home");
  revalidatePath("/");
  for (const locale of routing.locales) {
    revalidatePath(`/${locale}`);
  }

  return { ok: true, message: "首页内容已保存。" };
}
