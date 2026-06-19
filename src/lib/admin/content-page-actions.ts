"use server";

import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import {
  ensureDefaultPolicyPages,
  isPolicyPageKey,
  sanitizePolicySlug
} from "@/lib/content/policies";
import { routing, type Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";

function readText(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function readStatus(value: string) {
  return value === "draft" ? "draft" : "published";
}

function readSortOrder(value: string) {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : 0;
}

function editPath(key: string, params: Record<string, string>) {
  const searchParams = new URLSearchParams(params);
  return `/admin/content/policies/${key}/edit?${searchParams.toString()}`;
}

export async function savePolicyPage(formData: FormData) {
  await requireSuperAdmin("/admin/content/policies");
  await ensureDefaultPolicyPages();

  const key = readText(formData, "key");
  if (!isPolicyPageKey(key)) {
    redirect("/admin/content/policies?error=invalid_key");
  }

  const status = readStatus(readText(formData, "status"));
  const sortOrder = readSortOrder(readText(formData, "sortOrder"));

  const existing = await prisma.contentPage.findUnique({
    where: { key },
    include: {
      translations: true
    }
  });

  if (!existing) {
    redirect("/admin/content/policies?error=not_found");
  }

  const translations = routing.locales.map((locale) => {
    const title = readText(formData, `${locale}Title`);
    const content = readText(formData, `${locale}Content`);
    const slug = sanitizePolicySlug(readText(formData, `${locale}Slug`), key);

    return {
      locale,
      title: title || key,
      slug,
      content,
      seoTitle: readText(formData, `${locale}SeoTitle`) || null,
      focusKeyword: readText(formData, `${locale}FocusKeyword`) || null,
      metaDescription: readText(formData, `${locale}MetaDescription`) || null,
      ogTitle: readText(formData, `${locale}OgTitle`) || null,
      ogDescription: readText(formData, `${locale}OgDescription`) || null,
      ogImageUrl: readText(formData, `${locale}OgImageUrl`) || null
    };
  });

  const invalidLocale = translations.find((translation) => !translation.title || !translation.slug);
  if (invalidLocale) {
    redirect(editPath(key, { error: "invalid_translation" }));
  }

  await prisma.$transaction([
    prisma.contentPage.update({
      where: { id: existing.id },
      data: {
        status,
        sortOrder
      }
    }),
    ...translations.map((translation) =>
      prisma.contentPageTranslation.upsert({
        where: {
          pageId_locale: {
            pageId: existing.id,
            locale: translation.locale
          }
        },
        update: {
          title: translation.title,
          slug: translation.slug,
          content: translation.content,
          seoTitle: translation.seoTitle,
          focusKeyword: translation.focusKeyword,
          metaDescription: translation.metaDescription,
          ogTitle: translation.ogTitle,
          ogDescription: translation.ogDescription,
          ogImageUrl: translation.ogImageUrl
        },
        create: {
          pageId: existing.id,
          locale: translation.locale,
          title: translation.title,
          slug: translation.slug,
          content: translation.content,
          seoTitle: translation.seoTitle,
          focusKeyword: translation.focusKeyword,
          metaDescription: translation.metaDescription,
          ogTitle: translation.ogTitle,
          ogDescription: translation.ogDescription,
          ogImageUrl: translation.ogImageUrl
        }
      })
    )
  ]);

  await writeAuditLog({
    action: "update_policy_page",
    entityType: "content_page",
    entityId: existing.id,
    entityLabel: key,
    before: {
      status: existing.status,
      sortOrder: existing.sortOrder,
      translationCount: existing.translations.length
    },
    after: {
      status,
      sortOrder,
      translationCount: translations.length
    },
    metadata: {
      key,
      locales: translations.map((translation: { locale: Locale }) => translation.locale)
    }
  });

  redirect(editPath(key, { saved: "1" }));
}

export async function ensurePolicyPagesAction() {
  await requireSuperAdmin("/admin/content/policies");
  await ensureDefaultPolicyPages();

  redirect("/admin/content/policies?saved=1");
}
