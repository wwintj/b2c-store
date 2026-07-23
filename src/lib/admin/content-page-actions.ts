"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import {
  ensureDefaultPolicyPages,
  isPolicyPageKey,
  staticPolicyPages
} from "@/lib/content/policies";
import { routing, type Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";

export type PolicyPageActionState = {
  status: "idle" | "success" | "error";
  message: string;
  toastId: string;
};

function feedback(status: "success" | "error", message: string): PolicyPageActionState {
  return { status, message, toastId: randomUUID() };
}

function readText(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function readStatus(value: string) {
  return value === "draft" ? "draft" : "published";
}

export async function savePolicyPage(
  _previousState: PolicyPageActionState,
  formData: FormData
): Promise<PolicyPageActionState> {
  await requireSuperAdmin("/admin/content/legal");

  const key = readText(formData, "key");
  if (!isPolicyPageKey(key)) {
    return feedback("error", "政策页面无效，请刷新后重试。");
  }

  const existing = await prisma.contentPage.findUnique({
    where: { key },
    include: { translations: true }
  });
  if (!existing || existing.type !== "policy") {
    return feedback("error", "未找到该政策页面，请先补齐缺失政策页。");
  }

  const status = readStatus(readText(formData, "status"));
  const translations = routing.locales.map((locale) => ({
    locale,
    title: readText(formData, `${locale}Title`),
    slug: key,
    content: readText(formData, `${locale}Content`),
    seoTitle: readText(formData, `${locale}SeoTitle`) || null,
    focusKeyword: readText(formData, `${locale}FocusKeyword`) || null,
    metaDescription: readText(formData, `${locale}MetaDescription`) || null,
    ogTitle: readText(formData, `${locale}OgTitle`) || null,
    ogDescription: readText(formData, `${locale}OgDescription`) || null,
    ogImageUrl: readText(formData, `${locale}OgImageUrl`) || null
  }));

  const invalidLocale = translations.find((translation) => !translation.title || !translation.content);
  if (invalidLocale) {
    return feedback("error", `请补齐${invalidLocale.locale.toUpperCase()}语言的页面标题和正文。`);
  }

  const beforeByLocale = new Map(existing.translations.map((translation) => [translation.locale, translation]));
  const changedLocales = translations.filter((translation) => {
    const before = beforeByLocale.get(translation.locale);
    return !before || before.title !== translation.title || before.content !== translation.content ||
      before.seoTitle !== translation.seoTitle || before.focusKeyword !== translation.focusKeyword ||
      before.metaDescription !== translation.metaDescription || before.ogTitle !== translation.ogTitle ||
      before.ogDescription !== translation.ogDescription || before.ogImageUrl !== translation.ogImageUrl ||
      before.slug !== key;
  });
  const contentChanged = changedLocales.some((translation) => {
    const before = beforeByLocale.get(translation.locale);
    return !before || before.title !== translation.title || before.content !== translation.content;
  });
  const seoChanged = changedLocales.some((translation) => {
    const before = beforeByLocale.get(translation.locale);
    return !before || before.seoTitle !== translation.seoTitle || before.focusKeyword !== translation.focusKeyword ||
      before.metaDescription !== translation.metaDescription || before.ogTitle !== translation.ogTitle ||
      before.ogDescription !== translation.ogDescription || before.ogImageUrl !== translation.ogImageUrl;
  });

  try {
    await prisma.$transaction([
      prisma.contentPage.update({
        where: { id: existing.id },
        data: {
          status,
          sortOrder: staticPolicyPages[key].sortOrder
        }
      }),
      ...translations.map(({ locale, ...translation }) => prisma.contentPageTranslation.upsert({
        where: { pageId_locale: { pageId: existing.id, locale } },
        update: translation,
        create: { pageId: existing.id, locale, ...translation }
      }))
    ]);

    await writeAuditLog({
      action: "update_policy_page",
      entityType: "content_page",
      entityId: existing.id,
      entityLabel: key,
      before: { status: existing.status, sortOrder: existing.sortOrder },
      after: { status, sortOrder: staticPolicyPages[key].sortOrder },
      metadata: {
        key,
        changedLocales: changedLocales.map((translation: { locale: Locale }) => translation.locale),
        contentChanged,
        seoChanged
      }
    });

    revalidatePath(`/admin/content/policies/${key}/edit`);
    revalidatePath("/admin/content/legal");
    revalidatePath(`/${key}`);
    for (const locale of routing.locales) revalidatePath(`/${locale}/${key}`);
    revalidatePath("/sitemap.xml");

    return feedback("success", "政策页面已保存。");
  } catch {
    return feedback("error", "政策页面保存失败，请稍后重试。");
  }
}

export async function ensurePolicyPagesAction() {
  await requireSuperAdmin("/admin/content/legal");
  let result: Awaited<ReturnType<typeof ensureDefaultPolicyPages>>;
  try {
    result = await ensureDefaultPolicyPages();
  } catch {
    redirect("/admin/content/legal?error=repair_failed");
  }

  await writeAuditLog({
    action: "ensure_policy_pages",
    entityType: "content_page",
    entityLabel: "固定政策页面",
    after: result,
    metadata: {
      createdPages: result.createdPages,
      createdTranslations: result.createdTranslations
    }
  });

  revalidatePath("/admin/content/legal");
  redirect(`/admin/content/legal?repaired=1&pages=${result.createdPages}&translations=${result.createdTranslations}`);
}
