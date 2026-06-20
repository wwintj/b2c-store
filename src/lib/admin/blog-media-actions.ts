"use server";

import { requireSuperAdmin } from "@/lib/auth/guards";
import { getMediaLibrary } from "@/lib/admin/media-library";

export async function searchBlogMediaImages(queryInput = "") {
  await requireSuperAdmin("/admin/blog/posts/new");
  const query = queryInput.trim().slice(0, 100);
  const images = await getMediaLibrary({ kind: "image", query, sort: "latest" });
  return images.slice(0, 60).map((image) => ({
    id: image.id,
    url: image.publicUrl,
    alt: image.alt,
    title: image.title,
    displayName: image.displayName,
    fileName: image.fileName
  }));
}
