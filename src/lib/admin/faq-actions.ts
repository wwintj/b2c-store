"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { createFaqSlugFallback, normalizeFaqSlug } from "@/lib/faq";
import { prisma } from "@/lib/prisma";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function intValue(value: FormDataEntryValue | null) {
  const parsed = Number(text(value));
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

function faqEditPath(id?: string) {
  return id ? `/admin/faqs/${id}` : "/admin/faqs/new";
}

function redirectWithError(path: string, error: string): never {
  redirect(`${path}?error=${encodeURIComponent(error)}`);
}

async function revalidateFaqPaths(id?: string) {
  revalidatePath("/admin/faqs");
  revalidatePath("/faq");
  revalidatePath("/zh/faq");
  revalidatePath("/en/faq");
  revalidatePath("/es/faq");
  revalidatePath("/fr/faq");
  revalidatePath("/ru/faq");
  revalidatePath("/ar/faq");
  if (id) revalidatePath(`/admin/faqs/${id}`);
}

export async function saveFaqCategory(formData: FormData) {
  await requireSuperAdmin("/admin/faqs");

  const id = text(formData.get("categoryId"));
  const name = text(formData.get("name"));
  const slug = normalizeFaqSlug(text(formData.get("slug")) || name || createFaqSlugFallback("category"));
  const description = text(formData.get("description"));
  const sortOrder = intValue(formData.get("sortOrder"));
  const isActive = formData.get("isActive") === "on";

  if (!name || !slug) {
    redirectWithError("/admin/faqs", "missing_category_fields");
  }

  const before = id
    ? await prisma.faqCategory.findUnique({ where: { id } })
    : null;

  try {
    const category = id
      ? await prisma.faqCategory.update({
          where: { id },
          data: { name, slug, description: description || null, sortOrder, isActive }
        })
      : await prisma.faqCategory.create({
          data: { name, slug, description: description || null, sortOrder, isActive }
        });

    await writeAuditLog({
      action: id ? "update_faq_category" : "create_faq_category",
      entityType: "faq_category",
      entityId: category.id,
      entityLabel: category.name,
      before,
      after: category
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirectWithError("/admin/faqs", "category_slug_exists");
    }
    throw error;
  }

  await revalidateFaqPaths();
  redirect("/admin/faqs?saved=category");
}

export async function deleteFaqCategory(formData: FormData) {
  await requireSuperAdmin("/admin/faqs");

  const id = text(formData.get("id"));
  if (!id) redirectWithError("/admin/faqs", "missing_category_fields");

  const category = await prisma.faqCategory.delete({
    where: { id }
  });

  await writeAuditLog({
    action: "delete_faq_category",
    entityType: "faq_category",
    entityId: category.id,
    entityLabel: category.name,
    before: category,
    after: { deleted: true }
  });

  await revalidateFaqPaths();
  redirect("/admin/faqs?deleted=category");
}

export async function saveFaqItem(formData: FormData) {
  const id = text(formData.get("id"));
  await requireSuperAdmin(faqEditPath(id));

  const question = text(formData.get("question"));
  const answer = text(formData.get("answer"));
  const categoryId = text(formData.get("categoryId"));
  const sortOrder = intValue(formData.get("sortOrder"));
  const isPublished = formData.get("isPublished") === "on";
  const seoTitle = text(formData.get("seoTitle"));
  const seoDescription = text(formData.get("seoDescription"));

  if (!question || !answer) {
    redirectWithError(faqEditPath(id), "missing_required_fields");
  }

  const before = id
    ? await prisma.faqItem.findUnique({ where: { id } })
    : null;

  const item = id
    ? await prisma.faqItem.update({
        where: { id },
        data: {
          question,
          answer,
          categoryId: categoryId || null,
          sortOrder,
          isPublished,
          seoTitle: seoTitle || null,
          seoDescription: seoDescription || null
        }
      })
    : await prisma.faqItem.create({
        data: {
          question,
          answer,
          categoryId: categoryId || null,
          sortOrder,
          isPublished,
          seoTitle: seoTitle || null,
          seoDescription: seoDescription || null
        }
      });

  await writeAuditLog({
    action: id
      ? before?.isPublished !== isPublished
        ? isPublished
          ? "publish_faq"
          : "unpublish_faq"
        : "update_faq"
      : "create_faq",
    entityType: "faq_item",
    entityId: item.id,
    entityLabel: item.question,
    before,
    after: item
  });

  await revalidateFaqPaths(item.id);
  redirect(`/admin/faqs/${item.id}?saved=1`);
}

export async function deleteFaqItem(formData: FormData) {
  await requireSuperAdmin("/admin/faqs");

  const id = text(formData.get("id"));
  if (!id) redirectWithError("/admin/faqs", "missing_required_fields");

  const item = await prisma.faqItem.delete({
    where: { id }
  });

  await writeAuditLog({
    action: "delete_faq",
    entityType: "faq_item",
    entityId: item.id,
    entityLabel: item.question,
    before: item,
    after: { deleted: true }
  });

  await revalidateFaqPaths(item.id);
  redirect("/admin/faqs?deleted=faq");
}
