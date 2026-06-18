"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";

const reviewStatuses = ["pending", "approved", "hidden", "rejected"] as const;
const editRequestStatuses = ["approved", "rejected"] as const;

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function isReviewStatus(value: string): value is (typeof reviewStatuses)[number] {
  return reviewStatuses.includes(value as (typeof reviewStatuses)[number]);
}

function isEditRequestStatus(value: string): value is (typeof editRequestStatuses)[number] {
  return editRequestStatuses.includes(value as (typeof editRequestStatuses)[number]);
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

  const beforeReview = await prisma.productReview.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      rating: true,
      title: true,
      adminNote: true,
      productId: true,
      userId: true
    }
  });

  await prisma.productReview.update({
    where: { id },
    data: {
      status,
      adminNote: adminNote || null
    }
  });

  await writeAuditLog({
    action:
      status === "approved"
        ? "approve_review"
        : status === "hidden"
          ? "hide_review"
          : status === "rejected"
            ? "reject_review"
            : "update_review_status",
    entityType: "product_review",
    entityId: id,
    entityLabel: beforeReview?.title,
    before: beforeReview,
    after: {
      status,
      adminNote,
      productId: beforeReview?.productId,
      userId: beforeReview?.userId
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

  const review = await prisma.productReview.delete({
    where: { id }
  });

  await writeAuditLog({
    action: "delete_review",
    entityType: "product_review",
    entityId: id,
    entityLabel: review.title,
    before: {
      status: review.status,
      rating: review.rating,
      title: review.title,
      productId: review.productId,
      userId: review.userId
    },
    after: { deleted: true }
  });

  revalidatePath("/admin/reviews");
  revalidatePath("/products");

  redirect("/admin/reviews?deleted=1");
}

export async function reviewProductReviewEditRequest(formData: FormData) {
  const session = await requireSuperAdmin("/admin/reviews");

  const id = text(formData.get("id"));
  const decision = text(formData.get("decision"));
  const adminNote = text(formData.get("adminNote"));

  if (!id || !isEditRequestStatus(decision)) {
    redirect("/admin/reviews?error=invalid_status");
  }

  const editRequest = await prisma.productReviewEditRequest.findUnique({
    where: { id },
    include: {
      review: true
    }
  });

  if (!editRequest || editRequest.status !== "pending") {
    redirect("/admin/reviews?error=not_found");
  }

  const now = new Date();

  if (decision === "approved") {
    await prisma.$transaction(async (tx) => {
      await tx.productReview.update({
        where: { id: editRequest.reviewId },
        data: {
          rating: editRequest.rating,
          title: editRequest.title,
          content: editRequest.content,
          status: "approved"
        }
      });

      await tx.productReviewEditRequest.update({
        where: { id },
        data: {
          status: "approved",
          adminNote: adminNote || null,
          reviewedAt: now,
          reviewedById: session.user.id
        }
      });
    });
  } else {
    await prisma.productReviewEditRequest.update({
      where: { id },
      data: {
        status: "rejected",
        adminNote: adminNote || null,
        reviewedAt: now,
        reviewedById: session.user.id
      }
    });
  }

  await writeAuditLog({
    action: decision === "approved" ? "approve_review_edit_request" : "reject_review_edit_request",
    entityType: "product_review_edit_request",
    entityId: id,
    entityLabel: editRequest.title || editRequest.review.title,
    before: {
      reviewId: editRequest.reviewId,
      status: editRequest.status,
      review: {
        rating: editRequest.review.rating,
        title: editRequest.review.title
      }
    },
    after: {
      status: decision,
      reviewedAt: now,
      appliedToReview: decision === "approved"
    }
  });

  revalidatePath("/admin/reviews");
  revalidatePath(`/admin/reviews/${editRequest.reviewId}`);
  revalidatePath("/products");

  redirect(reviewDetailPath(editRequest.reviewId, { saved: decision === "approved" ? "edit_approved" : "edit_rejected" }));
}
