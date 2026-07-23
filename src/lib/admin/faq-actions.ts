"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import {
  faqFieldLimits,
  faqLocaleLabels,
  faqLocales,
  type FaqCategoryLocaleValue,
  type FaqItemLocaleValue
} from "@/lib/faq-localization";
import { createFaqSlugFallback, normalizeFaqSlug } from "@/lib/faq";
import { prisma } from "@/lib/prisma";

export type FaqActionResult = {
  ok: boolean;
  message: string;
  id?: string;
  locale?: string;
  field?: string;
};

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function intValue(value: FormDataEntryValue | null) {
  const parsed = Number(text(value));
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

function fail(message: string, locale?: string, field?: string): FaqActionResult {
  return { ok: false, message, locale, field };
}

function readItemTranslations(formData: FormData) {
  return Object.fromEntries(
    faqLocales.map((locale) => [
      locale,
      {
        question: text(formData.get(`${locale}_question`)),
        answer: text(formData.get(`${locale}_answer`))
      }
    ])
  ) as Record<(typeof faqLocales)[number], FaqItemLocaleValue>;
}

function readCategoryTranslations(formData: FormData) {
  return Object.fromEntries(
    faqLocales.map((locale) => [
      locale,
      {
        name: text(formData.get(`${locale}_name`)),
        description: text(formData.get(`${locale}_description`))
      }
    ])
  ) as Record<(typeof faqLocales)[number], FaqCategoryLocaleValue>;
}

function validateItemTranslations(values: ReturnType<typeof readItemTranslations>) {
  for (const locale of faqLocales) {
    const value = values[locale];
    if (value.question.length > faqFieldLimits.question) {
      return fail(`${faqLocaleLabels[locale]}问题不能超过 ${faqFieldLimits.question} 个字符。`, locale, "question");
    }
    if (value.answer.length > faqFieldLimits.answer) {
      return fail(`${faqLocaleLabels[locale]}答案不能超过 ${faqFieldLimits.answer} 个字符。`, locale, "answer");
    }
    if (Boolean(value.question) !== Boolean(value.answer)) {
      return fail(
        `${faqLocaleLabels[locale]}的问题和答案必须同时填写，或同时留空。`,
        locale,
        value.question ? "answer" : "question"
      );
    }
  }
  return null;
}

function validateCategoryTranslations(values: ReturnType<typeof readCategoryTranslations>) {
  for (const locale of faqLocales) {
    const value = values[locale];
    if (value.name.length > faqFieldLimits.categoryName) {
      return fail(`${faqLocaleLabels[locale]}分类名称不能超过 ${faqFieldLimits.categoryName} 个字符。`, locale, "name");
    }
    if (value.description.length > faqFieldLimits.categoryDescription) {
      return fail(`${faqLocaleLabels[locale]}分类描述不能超过 ${faqFieldLimits.categoryDescription} 个字符。`, locale, "description");
    }
    if (!value.name && value.description) {
      return fail(`${faqLocaleLabels[locale]}填写描述前必须先填写分类名称。`, locale, "name");
    }
  }
  return null;
}

function revalidateFaqPaths(id?: string) {
  revalidatePath("/admin/faqs");
  revalidatePath("/admin/faqs/categories");
  revalidatePath("/admin/faqs/new");
  revalidatePath("/faq");
  for (const locale of faqLocales) {
    revalidatePath(`/${locale}/faq`);
  }
  revalidatePath("/sitemap.xml");
  if (id) revalidatePath(`/admin/faqs/${id}`);
}

export async function saveFaqCategory(formData: FormData): Promise<FaqActionResult> {
  const id = text(formData.get("categoryId"));
  await requireSuperAdmin(id ? "/admin/faqs/categories" : "/admin/faqs/categories");

  const translations = readCategoryTranslations(formData);
  const translationError = validateCategoryTranslations(translations);
  if (translationError) return translationError;
  const configuredLocales = faqLocales.filter((locale) => translations[locale].name);
  if (!configuredLocales.length) {
    return fail("至少填写一种语言的分类名称。", "zh", "name");
  }

  const sourceLocale = faqLocales.includes(text(formData.get("sourceLocale")) as (typeof faqLocales)[number])
    ? text(formData.get("sourceLocale")) as (typeof faqLocales)[number]
    : configuredLocales[0];
  const source = translations[sourceLocale] || translations[configuredLocales[0]];
  const submittedSlug = text(formData.get("slug"));
  const rawSlug = submittedSlug || normalizeFaqSlug(source.name) || createFaqSlugFallback("category");
  const slug = normalizeFaqSlug(rawSlug);
  if (!slug || slug.length > faqFieldLimits.categorySlug || slug !== rawSlug.trim().toLowerCase()) {
    return fail("Slug 只能包含小写字母、数字和连字符，且不能超过 80 个字符。", undefined, "slug");
  }
  const sortOrder = intValue(formData.get("sortOrder"));
  const isActive = text(formData.get("isActive")) === "true";

  const [before, duplicate] = await Promise.all([
    id
      ? prisma.faqCategory.findUnique({ where: { id }, include: { translations: true } })
      : Promise.resolve(null),
    prisma.faqCategory.findFirst({
      where: { slug, ...(id ? { id: { not: id } } : {}) },
      select: { id: true }
    })
  ]);
  if (id && !before) return fail("FAQ 分类不存在或已被删除。");
  if (duplicate) return fail("该分类 Slug 已被使用。", undefined, "slug");
  const changedLocales = faqLocales.filter((locale) => {
    const previous = before?.translations.find((translation) => translation.locale === locale);
    return (previous?.name || "") !== translations[locale].name
      || (previous?.description || "") !== translations[locale].description;
  });

  try {
    const category = await prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.faqCategory.update({
            where: { id },
            data: { slug, sortOrder, isActive }
          })
        : await tx.faqCategory.create({
            data: {
              name: source.name,
              description: source.description || null,
              slug,
              sortOrder,
              isActive
            }
          });

      for (const locale of faqLocales) {
        const value = translations[locale];
        if (!value.name) {
          await tx.faqCategoryTranslation.deleteMany({
            where: { categoryId: saved.id, locale }
          });
          continue;
        }
        await tx.faqCategoryTranslation.upsert({
          where: { categoryId_locale: { categoryId: saved.id, locale } },
          update: { name: value.name, description: value.description || null },
          create: {
            categoryId: saved.id,
            locale,
            name: value.name,
            description: value.description || null
          }
        });
      }
      return saved;
    });

    await writeAuditLog({
      action: id ? "update_faq_category" : "create_faq_category",
      entityType: "faq_category",
      entityId: category.id,
      entityLabel: source.name,
      before: before
        ? { slug: before.slug, sortOrder: before.sortOrder, isActive: before.isActive }
        : null,
      after: { slug, sortOrder, isActive, configuredLocales, changedLocales }
    });
    revalidateFaqPaths();
    return { ok: true, id: category.id, message: id ? "FAQ 分类已保存。" : "FAQ 分类已创建。" };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return fail("该分类 Slug 已被使用。", undefined, "slug");
    }
    return fail("FAQ 分类保存失败，请稍后重试。");
  }
}

export async function deleteFaqCategoryById(id: string): Promise<FaqActionResult> {
  await requireSuperAdmin("/admin/faqs/categories");
  if (!id) return fail("请选择需要删除的分类。");
  const before = await prisma.faqCategory.findUnique({
    where: { id },
    include: { _count: { select: { items: true } } }
  });
  if (!before) return fail("FAQ 分类不存在或已被删除。");

  await prisma.faqCategory.delete({ where: { id } });
  await writeAuditLog({
    action: "delete_faq_category",
    entityType: "faq_category",
    entityId: id,
    entityLabel: before.name,
    before: { slug: before.slug, itemCount: before._count.items },
    after: { deleted: true, itemsUncategorized: before._count.items }
  });
  revalidateFaqPaths();
  return { ok: true, message: "分类已删除，原 FAQ 条目已变为未分类。" };
}

export async function saveFaqItem(formData: FormData): Promise<FaqActionResult> {
  const id = text(formData.get("id"));
  await requireSuperAdmin(id ? `/admin/faqs/${id}` : "/admin/faqs/new");
  const translations = readItemTranslations(formData);
  const translationError = validateItemTranslations(translations);
  if (translationError) return translationError;

  const categoryId = text(formData.get("categoryId"));
  const sortOrder = intValue(formData.get("sortOrder"));
  const intent = text(formData.get("intent"));
  const isPublished = intent === "publish" || text(formData.get("isPublished")) === "true";
  const sourceLocale = faqLocales.includes(text(formData.get("sourceLocale")) as (typeof faqLocales)[number])
    ? text(formData.get("sourceLocale")) as (typeof faqLocales)[number]
    : "zh";
  const completeLocales = faqLocales.filter((locale) => (
    Boolean(translations[locale].question && translations[locale].answer)
  ));

  const [before, category] = await Promise.all([
    id
      ? prisma.faqItem.findUnique({ where: { id }, include: { translations: true } })
      : Promise.resolve(null),
    categoryId
      ? prisma.faqCategory.findUnique({ where: { id: categoryId }, select: { id: true } })
      : Promise.resolve(null)
  ]);
  if (id && !before) return fail("FAQ 不存在或已被删除。");
  if (categoryId && !category) return fail("所选 FAQ 分类不存在。", undefined, "categoryId");
  const legacyComplete = Boolean(before?.question.trim() && before?.answer.trim());
  if (!completeLocales.length && !legacyComplete) {
    return fail("至少填写一种语言的完整问题和答案。", sourceLocale, "question");
  }
  if (isPublished && !completeLocales.length && !legacyComplete) {
    return fail("发布前必须至少有一种语言的完整问题和答案。", sourceLocale, "question");
  }

  const source = translations[sourceLocale].question
    ? translations[sourceLocale]
    : translations[completeLocales[0]];
  const changedLocales = faqLocales.filter((locale) => {
    const previous = before?.translations.find((translation) => translation.locale === locale);
    return (previous?.question || "") !== translations[locale].question
      || (previous?.answer || "") !== translations[locale].answer;
  });
  const translationCompleteness = Object.fromEntries(
    faqLocales.map((locale) => [
      locale,
      Boolean(translations[locale].question && translations[locale].answer)
    ])
  );
  try {
    const item = await prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.faqItem.update({
            where: { id },
            data: { categoryId: categoryId || null, sortOrder, isPublished }
          })
        : await tx.faqItem.create({
            data: {
              // The legacy column remains VARCHAR(191); the translation keeps the full 300-character question.
              question: Array.from(source.question).slice(0, 191).join(""),
              answer: source.answer,
              categoryId: categoryId || null,
              sortOrder,
              isPublished
            }
          });

      for (const locale of faqLocales) {
        const value = translations[locale];
        if (!value.question && !value.answer) {
          await tx.faqItemTranslation.deleteMany({
            where: { faqItemId: saved.id, locale }
          });
          continue;
        }
        await tx.faqItemTranslation.upsert({
          where: { faqItemId_locale: { faqItemId: saved.id, locale } },
          update: { question: value.question, answer: value.answer },
          create: {
            faqItemId: saved.id,
            locale,
            question: value.question,
            answer: value.answer
          }
        });
      }
      return saved;
    });

    await writeAuditLog({
      action: id
        ? before?.isPublished !== isPublished
          ? isPublished ? "publish_faq" : "unpublish_faq"
          : "update_faq"
        : "create_faq",
      entityType: "faq_item",
      entityId: item.id,
      entityLabel: source?.question || before?.question || "FAQ",
      before: before
        ? { categoryId: before.categoryId, sortOrder: before.sortOrder, isPublished: before.isPublished }
        : null,
      after: {
        categoryId: categoryId || null,
        sortOrder,
        isPublished,
        changedLocales,
        translationCount: completeLocales.length,
        translationCompleteness,
        legacyAvailable: legacyComplete || Boolean(source?.question && source?.answer)
      }
    });
    revalidateFaqPaths(item.id);
    return { ok: true, id: item.id, message: id ? "FAQ 已保存。" : "FAQ 已创建。" };
  } catch {
    return fail("FAQ 保存失败，请稍后重试。");
  }
}

export async function deleteFaqItemById(id: string): Promise<FaqActionResult> {
  await requireSuperAdmin("/admin/faqs");
  if (!id) return fail("请选择需要删除的 FAQ。");
  const before = await prisma.faqItem.findUnique({ where: { id } });
  if (!before) return fail("FAQ 不存在或已被删除。");
  await prisma.faqItem.delete({ where: { id } });
  await writeAuditLog({
    action: "delete_faq",
    entityType: "faq_item",
    entityId: id,
    entityLabel: before.question,
    before: { isPublished: before.isPublished, categoryId: before.categoryId },
    after: { deleted: true }
  });
  revalidateFaqPaths(id);
  return { ok: true, message: "FAQ 已删除。" };
}

export async function bulkUpdateFaqItems(
  ids: string[],
  operation: "publish" | "draft" | "delete"
): Promise<FaqActionResult> {
  await requireSuperAdmin("/admin/faqs");
  const uniqueIds = Array.from(new Set(ids.filter(Boolean))).slice(0, 101);
  if (!uniqueIds.length) return fail("请先选择 FAQ。");
  if (uniqueIds.length > 100) return fail("单次最多操作 100 条 FAQ。");

  const existing = await prisma.faqItem.findMany({
    where: { id: { in: uniqueIds } },
    include: { translations: true }
  });
  if (existing.length !== uniqueIds.length) return fail("部分 FAQ 不存在，请刷新页面后重试。");
  if (operation === "publish") {
    const invalid = existing.find((item) => {
      const legacyComplete = Boolean(item.question.trim() && item.answer.trim());
      const translatedComplete = item.translations.some((translation) => (
        Boolean(translation.question.trim() && translation.answer.trim())
      ));
      return !legacyComplete && !translatedComplete;
    });
    if (invalid) return fail("所选 FAQ 中存在无可用内容的条目，无法批量发布。");
  }

  await prisma.$transaction(async (tx) => {
    if (operation === "delete") {
      await tx.faqItem.deleteMany({ where: { id: { in: uniqueIds } } });
    } else {
      await tx.faqItem.updateMany({
        where: { id: { in: uniqueIds } },
        data: { isPublished: operation === "publish" }
      });
    }
  });
  await writeAuditLog({
    action: operation === "delete"
      ? "bulk_delete_faq"
      : operation === "publish"
        ? "bulk_publish_faq"
        : "bulk_unpublish_faq",
    entityType: "faq_item",
    entityLabel: `${uniqueIds.length} 条 FAQ`,
    after: { operation, count: uniqueIds.length, ids: uniqueIds }
  });
  revalidateFaqPaths();
  return {
    ok: true,
    message: operation === "delete"
      ? `已删除 ${uniqueIds.length} 条 FAQ。`
      : operation === "publish"
        ? `已发布 ${uniqueIds.length} 条 FAQ。`
        : `已将 ${uniqueIds.length} 条 FAQ 转为草稿。`
  };
}
