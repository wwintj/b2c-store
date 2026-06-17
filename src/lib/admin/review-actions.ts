"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

const reviewStatuses = ["pending", "approved", "hidden", "rejected"] as const;

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function isReviewStatus(value: string): value is (typeof reviewStatuses)[number] {
  return reviewStatuses.includes(value as (typeof reviewStatuses)[number]);
}

function reviewDetailPath(id: string, params?: Record<string, string>) {
  const query = new URLSearchParams(params).toString();
  return `/admin/reviews/${id}${query ? `?${query}` : ""}`;
}

export async function updateProductReviewStatus(formData: FormData) {
  await requireSuperAdmin("/admin/reviews");

  const id = text(formData.get("id"));
  const status = text(formData.get("status"));
  const adminNote = text(formData.get("adminNote"));

  if (!id || !isReviewStatus(status)) {
    redirect("/admin/reviews?error=invalid_status");
  }

  await prisma.productReview.update({
    where: { id },
    data: {
      status,
      adminNote: adminNote || null
    }
  });

  revalidatePath("/admin/reviews");
  revalidatePath(`/admin/reviews/${id}`);
  revalidatePath("/products");

  redirect(reviewDetailPath(id, { saved: "1" }));
}

export async function deleteProductReview(formData: FormData) {
  await requireSuperAdmin("/admin/reviews");

  const id = text(formData.get("id"));

  if (!id) {
    redirect("/admin/reviews?error=not_found");
  }

  await prisma.productReview.delete({
    where: { id }
  });

  revalidatePath("/admin/reviews");
  revalidatePath("/products");

  redirect("/admin/reviews?deleted=1");
}
