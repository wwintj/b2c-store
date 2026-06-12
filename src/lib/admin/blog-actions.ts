"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth/guards";
import {
  createBlogSlugFallback,
  isBlogPostStatus,
  normalizeBlogSlug
} from "@/lib/blog";
import { prisma } from "@/lib/prisma";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function redirectWithError(path: string, error: string): never {
  redirect(`${path}?error=${encodeURIComponent(error)}`);
}

function parsePublishedAt(value: string) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function editPath(id?: string) {
  return id ? `/admin/blog/${id}` : "/admin/blog/new";
}

export async function saveBlogPost(formData: FormData) {
  const id = text(formData.get("id"));
  await requireSuperAdmin(editPath(id));

  const title = text(formData.get("title"));
  const rawSlug = text(formData.get("slug")) || createBlogSlugFallback();
  const slug = normalizeBlogSlug(rawSlug);
  const excerpt = text(formData.get("excerpt"));
  const content = text(formData.get("content"));
  const coverImageUrl = text(formData.get("coverImageUrl"));
  const statusInput = text(formData.get("status"));
  const status = isBlogPostStatus(statusInput) ? statusInput : "draft";
  const seoTitle = text(formData.get("seoTitle"));
  const seoDescription = text(formData.get("seoDescription"));
  const submittedPublishedAt = parsePublishedAt(text(formData.get("publishedAt")));
  const publishedAt = status === "published" ? submittedPublishedAt ?? new Date() : null;

  if (!title || !slug || !content || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    redirectWithError(editPath(id), "missing_required_fields");
  }

  let savedId = id;

  try {
    const post = id
      ? await prisma.blogPost.update({
          where: { id },
          data: {
            slug,
            title,
            excerpt: excerpt || null,
            content,
            coverImageUrl: coverImageUrl || null,
            status,
            seoTitle: seoTitle || null,
            seoDescription: seoDescription || null,
            publishedAt
          }
        })
      : await prisma.blogPost.create({
          data: {
            slug,
            title,
            excerpt: excerpt || null,
            content,
            coverImageUrl: coverImageUrl || null,
            status,
            seoTitle: seoTitle || null,
            seoDescription: seoDescription || null,
            publishedAt
          }
        });
    savedId = post.id;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirectWithError(editPath(id), "slug_exists");
    }

    throw error;
  }

  revalidatePath("/admin/blog");
  revalidatePath(`/admin/blog/${savedId}`);
  revalidatePath("/blog");
  revalidatePath(`/blog/${slug}`);
  redirect(`/admin/blog/${savedId}`);
}

export async function deleteBlogPost(formData: FormData) {
  await requireSuperAdmin("/admin/blog");

  const id = text(formData.get("id"));
  if (!id) {
    redirectWithError("/admin/blog", "missing_required_fields");
  }

  const post = await prisma.blogPost.delete({
    where: { id },
    select: { slug: true }
  });

  revalidatePath("/admin/blog");
  revalidatePath("/blog");
  revalidatePath(`/blog/${post.slug}`);
  redirect("/admin/blog");
}
