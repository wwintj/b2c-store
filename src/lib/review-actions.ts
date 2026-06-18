"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { adminUrl, notifyAdmin } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

const REVIEW_WINDOW_DAYS = 90;
const FOLLOW_UP_WINDOW_DAYS = 180;

function daysAfter(date: Date, days: number) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function isWithinDays(date: Date, days: number) {
  return Date.now() <= daysAfter(date, days).getTime();
}

export async function submitProductReview(formData: FormData) {
  const session = await auth();

  if (!session?.user?.id) {
    return { ok: false, error: "not_signed_in" as const };
  }

  const orderId = text(formData.get("orderId"));
  const orderItemId = text(formData.get("orderItemId"));
  const productId = text(formData.get("productId"));
  const rating = Number(text(formData.get("rating")));
  const title = text(formData.get("title"));
  const content = text(formData.get("content"));

  if (!orderId || !orderItemId || !productId || !Number.isInteger(rating) || rating < 1 || rating > 5 || !content) {
    return { ok: false, error: "invalid_fields" as const };
  }

  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      userId: session.user.id,
      deletedAt: null
    },
    include: {
      items: {
        where: {
          id: orderItemId,
          productId
        }
      }
    }
  });

  const item = order?.items[0];
  if (!order || !item) {
    return { ok: false, error: "not_allowed" as const };
  }

  if (order.status !== "completed") {
    return { ok: false, error: "order_not_completed" as const };
  }

  if (order.paymentStatus !== "paid") {
    return { ok: false, error: "payment_not_completed" as const };
  }

  if (!isWithinDays(order.updatedAt, REVIEW_WINDOW_DAYS)) {
    return { ok: false, error: "review_period_expired" as const };
  }

  const existing = await prisma.productReview.findFirst({
    where: {
      productId,
      orderItemId,
      userId: session.user.id
    },
    select: { id: true }
  });

  if (existing) {
    return { ok: false, error: "already_reviewed" as const };
  }

  try {
    const review = await prisma.productReview.create({
      data: {
        productId,
        orderId,
        orderItemId,
        userId: session.user.id,
        email: session.user.email || order.email,
        name: session.user.name || order.name,
        rating,
        title: title || null,
        content,
        status: "pending",
        isVerifiedPurchase: true
      }
    });

    await notifyAdmin("new_product_review", {
      subject: `收到新商品評價：${item.productName}`,
      text: [
        "⭐ 收到新商品評價",
        "",
        `商品：${item.productName}`,
        `評分：${rating}/5`,
        `用戶：${session.user.email || order.email}`,
        `訂單號：${order.orderNumber}`,
        "",
        `後台查看：${adminUrl(`/admin/reviews/${review.id}`)}`
      ].join("\n")
    });

    await writeAuditLog({
      action: "submit_product_review",
      entityType: "product_review",
      entityId: review.id,
      entityLabel: review.title,
      before: null,
      after: {
        productId,
        orderId,
        orderItemId,
        userId: session.user.id,
        rating,
        status: "pending"
      }
    });
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
      return { ok: false, error: "already_reviewed" as const };
    }

    return { ok: false, error: "failed" as const };
  }

  revalidatePath(`/account/orders/${orderId}`);
  revalidatePath(`/products`);

  return { ok: true as const };
}

export async function submitProductReviewEditRequest(formData: FormData) {
  const session = await auth();

  if (!session?.user?.id) {
    return { ok: false, error: "not_signed_in" as const };
  }

  const reviewId = text(formData.get("reviewId"));
  const content = text(formData.get("content"));

  if (!reviewId || !content) {
    return { ok: false, error: "invalid_fields" as const };
  }

  if (content.length > 2000) {
    return { ok: false, error: "invalid_fields" as const };
  }

  const review = await prisma.productReview.findFirst({
    where: {
      id: reviewId,
      userId: session.user.id
    },
    include: {
      order: {
        select: {
          id: true,
          status: true,
          paymentStatus: true,
          orderNumber: true,
          updatedAt: true
        }
      },
      product: {
        select: {
          id: true,
          slug: true,
          translations: {
            select: { name: true },
            take: 1
          }
        }
      }
    }
  });

  if (!review) {
    return { ok: false, error: "not_found" as const };
  }

  if (review.status !== "approved") {
    return { ok: false, error: "review_not_approved" as const };
  }

  if (review.order?.status !== "completed") {
    return { ok: false, error: "order_not_completed" as const };
  }

  if (review.order.paymentStatus !== "paid") {
    return { ok: false, error: "payment_not_completed" as const };
  }

  if (!isWithinDays(review.order.updatedAt, FOLLOW_UP_WINDOW_DAYS)) {
    return { ok: false, error: "follow_up_period_expired" as const };
  }

  const existingFollowUp = await prisma.productReviewEditRequest.findFirst({
    where: {
      reviewId: review.id
    }
  });

  if (existingFollowUp) {
    return { ok: false, error: "follow_up_already_exists" as const };
  }

  const request = await prisma.productReviewEditRequest.create({
    data: {
      reviewId: review.id,
      productId: review.productId,
      userId: session.user.id,
      rating: review.rating,
      title: null,
      content,
      status: "pending"
    }
  });

  await notifyAdmin("new_product_review", {
    subject: `收到商品追評申請：${review.product.translations[0]?.name || review.product.slug}`,
    text: [
      "✏️ 收到商品追評申請",
      "",
      `商品：${review.product.translations[0]?.name || review.product.slug}`,
      `用戶：${session.user.email || review.email || "-"}`,
      review.order?.orderNumber ? `訂單號：${review.order.orderNumber}` : "",
      "",
      `後台查看：${adminUrl(`/admin/reviews/${review.id}`)}`
    ].filter(Boolean).join("\n")
  });

  await writeAuditLog({
    action: "create_review_follow_up",
    entityType: "product_review_edit_request",
    entityId: request.id,
    entityLabel: review.title,
    before: {
      reviewId: review.id,
      rating: review.rating,
      title: review.title
    },
    after: {
      reviewId: review.id,
      productId: review.productId,
      orderId: review.order?.id,
      status: "pending"
    }
  });

  revalidatePath("/account/reviews");
  revalidatePath(`/account/reviews/${review.id}/edit`);

  return { ok: true as const };
}
