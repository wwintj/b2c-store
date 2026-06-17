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
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";
import { saveUploadedFile } from "@/lib/uploads/file-storage";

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
  const beforePost = id
    ? await prisma.blogPost.findUnique({
        where: { id },
        select: {
          id: true,
          slug: true,
          title: true,
          status: true,
          publishedAt: true,
          seoTitle: true,
          seoDescription: true
        }
      })
    : null;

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
    await writeAuditLog({
      action: id
        ? beforePost?.status !== status
          ? status === "published"
            ? "publish_blog_post"
            : "unpublish_blog_post"
          : "update_blog_post"
        : "create_blog_post",
      entityType: "blog_post",
      entityId: post.id,
      entityLabel: title,
      before: beforePost,
      after: {
        slug,
        title,
        excerptLength: excerpt.length,
        contentLength: content.length,
        coverImageUrl,
        status,
        seoTitle,
        seoDescription,
        publishedAt
      }
    });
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
  redirect(`/admin/blog/${savedId}?saved=${status}`);
}

export async function deleteBlogPost(formData: FormData) {
  await requireSuperAdmin("/admin/blog");

  const id = text(formData.get("id"));
  if (!id) {
    redirectWithError("/admin/blog", "missing_required_fields");
  }

  const post = await prisma.blogPost.delete({
    where: { id },
    select: { id: true, slug: true, title: true, status: true }
  });

  await writeAuditLog({
    action: "delete_blog_post",
    entityType: "blog_post",
    entityId: post.id,
    entityLabel: post.title,
    before: post,
    after: { deleted: true }
  });

  revalidatePath("/admin/blog");
  revalidatePath("/blog");
  revalidatePath(`/blog/${post.slug}`);
  redirect("/admin/blog");
}

export async function uploadBlogImage(formData: FormData) {
  await requireSuperAdmin("/admin/blog");

  const file = formData.get("image");
  if (!(file instanceof File) || !file.name || file.size === 0) {
    return {
      ok: false,
      message: "請選擇要上傳的圖片。"
    };
  }

  try {
    const metadata = await saveUploadedFile(file, "blogImage", "uploads/blog/images");

    return {
      ok: true,
      message: "圖片已上傳並插入正文。",
      url: metadata.url,
      originalFileName: metadata.originalFileName,
      storedFileName: metadata.storedFileName,
      mimeType: metadata.mimeType,
      size: metadata.size
    };
  } catch (error) {
    if (error instanceof Error && error.message === "file_too_large") {
      return {
        ok: false,
        message: "圖片超過 10MB，請壓縮後再上傳。"
      };
    }

    return {
      ok: false,
      message: "圖片格式不支援，請上傳 jpg、png 或 webp。"
    };
  }
}
