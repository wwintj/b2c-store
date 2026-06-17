"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { adminUrl, notifyAdmin } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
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
  const canReview =
    order &&
    item &&
    (order.paymentStatus === "paid" || ["confirmed", "shipped", "completed"].includes(order.status));

  if (!canReview) {
    return { ok: false, error: "not_allowed" as const };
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
