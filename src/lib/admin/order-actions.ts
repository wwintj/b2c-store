"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  isOrderStatus,
  isPaymentStatus,
  orderStatusLabels,
  paymentStatusLabels
} from "@/lib/admin/order-status";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { adminUrl, notifyAdmin, notifyCustomer, storefrontUrl } from "@/lib/notifications";
import { restoreInventoryForOrder } from "@/lib/inventory";
import {
  orderStatusUpdatedEmail,
  paymentStatusUpdatedEmail,
  shipmentUpdatedEmail
} from "@/lib/notifications/email-templates";
import { captureAuditRequestContext, writeAuditLog } from "@/lib/admin/audit-log";
import { canMoveOrderToTrash } from "@/lib/admin/order-trash-policy";
import {
  buildAdminOrderDetailHref,
  safeAdminOrdersReturnTo,
  withAdminOrdersFeedback
} from "@/lib/admin/orders-ui";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";
import {
  releaseOrderCouponReservation
} from "@/lib/coupons/coupon-lifecycle";
import {
  lockOrderForUpdate,
  transitionOrderToPaidInTransaction
} from "@/lib/payments/order-payment-transition";
import { resolvePaymentStatusWrite } from "@/lib/payments/order-state-write-policy";
import { notifyRestoredOrderPayment } from "@/lib/payment-service";
import { getSiteSettings } from "@/lib/settings/site-settings";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function orderDetailPath(
  id: string,
  returnTo: string,
  params?: { saved?: string; error?: string }
) {
  const feedback = params?.saved
    ? { key: "saved" as const, value: params.saved }
    : params?.error
      ? { key: "error" as const, value: params.error }
      : undefined;
  return buildAdminOrderDetailHref(id, returnTo, feedback);
}

function returnToFrom(formData: FormData) {
  return safeAdminOrdersReturnTo(formData.get("returnTo"));
}

function ordersErrorPath(returnTo: string, error: string) {
  return withAdminOrdersFeedback(returnTo, "error", error);
}

function readDateTime(value: string) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isDigitalDeliveryStatus(value: string) {
  return value === "pending" || value === "delivered" || value === "cancelled";
}

function isServiceStatus(value: string) {
  return (
    value === "pending" ||
    value === "scheduled" ||
    value === "in_progress" ||
    value === "completed" ||
    value === "cancelled"
  );
}

function paymentProviderLabel(provider: string | null) {
  if (provider === "stripe") return "Stripe";
  if (provider === "paypal") return "PayPal";
  if (provider === "alipay") return "支付宝";
  if (provider === "wechat_pay") return "微信支付";
  return provider || "-";
}

export async function updateAdminOrderStatus(formData: FormData) {
  await requireSuperAdmin("/admin/orders");

  const returnTo = returnToFrom(formData);
  const id = text(formData.get("id"));
  const status = text(formData.get("status"));
  const paymentStatus = text(formData.get("paymentStatus"));

  if (!id || !isOrderStatus(status) || !isPaymentStatus(paymentStatus)) {
    redirect(id ? orderDetailPath(id, returnTo, { error: "invalid_status" }) : ordersErrorPath(returnTo, "invalid_fields"));
  }

  const order = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      orderNumber: true,
      email: true,
      status: true,
      paymentStatus: true,
      paidAt: true,
      paymentReviewStatus: true,
      paymentReviewedAt: true,
      deletedAt: true
    }
  });

  if (!order) {
    redirect(ordersErrorPath(returnTo, "not_found"));
  }

  if (order.deletedAt) {
    redirect(orderDetailPath(id, returnTo, { error: "deleted_order" }));
  }

  const now = new Date();
  const transition = await prisma.$transaction(async (tx) => {
    let previousOrder;
    let updatedOrder;
    let paymentChanged = false;

    if (paymentStatus === "paid") {
      const paidResult = await transitionOrderToPaidInTransaction({
        client: tx,
        orderId: id,
        source: "admin_status_update",
        orderUpdates: {
          status,
          paymentReviewStatus: "approved",
          paymentReviewedAt: now
        },
        now
      });
      previousOrder = paidResult.previousOrder ?? paidResult.order;
      if (!previousOrder) return { outcome: "not_found" as const };
      if (previousOrder.deletedAt) return { outcome: "deleted_order" as const };
      paymentChanged = paidResult.changed;
      updatedOrder = paidResult.order;

      if (!paidResult.changed && (
        previousOrder.status !== status ||
        previousOrder.paymentReviewStatus !== "approved"
      )) {
        updatedOrder = await tx.order.update({
          where: { id },
          data: {
            status,
            paymentReviewStatus: "approved",
            paymentReviewedAt: previousOrder.paymentReviewedAt ?? now
          },
          select: {
            id: true,
            orderNumber: true,
            email: true,
            name: true,
            currency: true,
            totalAmount: true,
            status: true,
            paymentStatus: true,
            paymentProvider: true,
            paymentReference: true,
            paidAt: true,
            paymentReviewStatus: true,
            paymentReviewedAt: true,
            paymentReviewNote: true,
            adminNote: true,
            deletedAt: true
          }
        });
      }
    } else {
      previousOrder = await lockOrderForUpdate(tx, id);
      if (!previousOrder) return { outcome: "not_found" as const };
      if (previousOrder.deletedAt) return { outcome: "deleted_order" as const };
      const paymentWrite = resolvePaymentStatusWrite({
        currentPaymentStatus: previousOrder.paymentStatus,
        requestedPaymentStatus: paymentStatus
      });
      if (!paymentWrite.allowed) {
        return { outcome: paymentWrite.error };
      }
      paymentChanged = previousOrder.paymentStatus !== paymentStatus;
      updatedOrder = await tx.order.update({
        where: { id },
        data: { status, paymentStatus },
        select: {
          id: true,
          orderNumber: true,
          email: true,
          name: true,
          currency: true,
          totalAmount: true,
          status: true,
          paymentStatus: true,
          paymentProvider: true,
          paymentReference: true,
          paidAt: true,
          paymentReviewStatus: true,
          paymentReviewedAt: true,
          paymentReviewNote: true,
          adminNote: true,
          deletedAt: true
        }
      });
    }

    if (!updatedOrder) return { outcome: "not_found" as const };

    const statusChanged = previousOrder.status !== status;
    const paymentReviewChanged = paymentStatus === "paid" && previousOrder.paymentReviewStatus !== "approved";

    if (statusChanged && status === "cancelled") {
      if (updatedOrder.paymentStatus !== "paid") {
        await releaseOrderCouponReservation({
          client: tx,
          orderId: id,
          reason: "cancelled",
          source: "admin_status_update"
        });
      }
      await restoreInventoryForOrder(tx, id);
    }

    return {
      outcome: "updated" as const,
      previousOrder,
      updatedOrder,
      statusChanged,
      paymentChanged,
      paymentReviewChanged
    };
  });

  if (transition.outcome === "not_found") {
    redirect(ordersErrorPath(returnTo, "not_found"));
  }
  if (transition.outcome === "deleted_order") {
    redirect(orderDetailPath(id, returnTo, { error: "deleted_order" }));
  }
  if (transition.outcome === "paid_status_irreversible") {
    redirect(orderDetailPath(id, returnTo, { error: "paid_status_irreversible" }));
  }

  const previousOrder = transition.previousOrder;
  const updatedOrder = transition.updatedOrder;

  if (transition.statusChanged) {
    await writeAuditLog({
      action: "update_order_status",
      entityType: "order",
      entityId: previousOrder.id,
      entityLabel: previousOrder.orderNumber,
      before: { status: previousOrder.status },
      after: { status }
    });

    const customerEmail = orderStatusUpdatedEmail({
      siteName: (await getSiteSettings()).frontendSiteName,
      orderNumber: previousOrder.orderNumber,
      status: orderStatusLabels[status as keyof typeof orderStatusLabels] ?? status,
      orderUrl: storefrontUrl(`/account/orders/${previousOrder.id}`)
    });
    await notifyCustomer("order_status_changed", {
      to: previousOrder.email,
      ...customerEmail
    });
    await notifyAdmin("order_status_changed", {
      subject: `订单状态已更新：${previousOrder.orderNumber}`,
      text: [
        "🔄 订单状态已更新",
        "",
        `订单号：${previousOrder.orderNumber}`,
        `原狀態：${orderStatusLabels[previousOrder.status as keyof typeof orderStatusLabels] ?? previousOrder.status}`,
        `新狀態：${orderStatusLabels[status as keyof typeof orderStatusLabels] ?? status}`,
        `操作時間：${new Date().toISOString()}`,
        "",
        `後台查看：${adminUrl(`/admin/orders/${previousOrder.id}`)}`
      ].join("\n")
    });
  }

  if (transition.paymentChanged) {
    await writeAuditLog({
      action: "update_payment_status",
      entityType: "order",
      entityId: previousOrder.id,
      entityLabel: previousOrder.orderNumber,
      before: { paymentStatus: previousOrder.paymentStatus },
      after: {
        paymentStatus,
        ...(paymentStatus === "paid" ? { paidAt: updatedOrder.paidAt } : {}),
        ...(transition.paymentReviewChanged
          ? {
              paymentReviewStatus: "approved",
              paymentReviewedAt: updatedOrder.paymentReviewedAt
            }
          : {})
      }
    });

    const customerEmail = paymentStatusUpdatedEmail({
      siteName: (await getSiteSettings()).frontendSiteName,
      orderNumber: previousOrder.orderNumber,
      paymentStatus: paymentStatusLabels[paymentStatus as keyof typeof paymentStatusLabels] ?? paymentStatus,
      orderUrl: storefrontUrl(`/account/orders/${previousOrder.id}`)
    });
    await notifyCustomer("payment_status_changed", {
      to: previousOrder.email,
      ...customerEmail
    });
    await notifyAdmin("payment_status_changed", {
      subject: `支付狀態已更新：${previousOrder.orderNumber}`,
      text: [
        "💳 支付狀態已更新",
        "",
        `订单号：${previousOrder.orderNumber}`,
        `原支付狀態：${paymentStatusLabels[previousOrder.paymentStatus as keyof typeof paymentStatusLabels] ?? previousOrder.paymentStatus}`,
        `新支付狀態：${paymentStatusLabels[paymentStatus as keyof typeof paymentStatusLabels] ?? paymentStatus}`,
        `操作時間：${new Date().toISOString()}`,
        "",
        `後台查看：${adminUrl(`/admin/orders/${previousOrder.id}`)}`
      ].join("\n")
    });
  }

  if (transition.paymentReviewChanged) {
    await writeAuditLog({
      action: "sync_payment_review_status",
      entityType: "order",
      entityId: previousOrder.id,
      entityLabel: previousOrder.orderNumber,
      before: {
        paymentReviewStatus: previousOrder.paymentReviewStatus,
        paymentReviewedAt: previousOrder.paymentReviewedAt
      },
      after: {
        paymentReviewStatus: "approved",
        paymentReviewedAt: updatedOrder.paymentReviewedAt
      },
      metadata: {
        paymentStatus,
        status
      }
    });
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/account/orders");

  redirect(orderDetailPath(id, returnTo, { saved: "status" }));
}

export async function updateAdminOrderManagement(formData: FormData) {
  await requireSuperAdmin("/admin/orders");

  const returnTo = returnToFrom(formData);
  const id = text(formData.get("id"));
  const adminNote = text(formData.get("adminNote"));
  const trackingCarrier = text(formData.get("trackingCarrier"));
  const trackingNumber = text(formData.get("trackingNumber"));
  const trackingUrl = text(formData.get("trackingUrl"));
  const shippedAt = readDateTime(text(formData.get("shippedAt")));

  if (!id) {
    redirect(ordersErrorPath(returnTo, "invalid_fields"));
  }

  const order = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      orderNumber: true,
      email: true,
      trackingCarrier: true,
      trackingNumber: true,
      trackingUrl: true,
      shippedAt: true,
      adminNote: true,
      deletedAt: true
    }
  });

  if (!order) {
    redirect(ordersErrorPath(returnTo, "not_found"));
  }

  if (order.deletedAt) {
    redirect(orderDetailPath(id, returnTo, { error: "deleted_order" }));
  }

  const updatedOrder = await prisma.order.update({
    where: { id },
    data: {
      adminNote: adminNote || null,
      trackingCarrier: trackingCarrier || null,
      trackingNumber: trackingNumber || null,
      trackingUrl: trackingUrl || null,
      shippedAt
    },
    select: {
      id: true,
      orderNumber: true,
      email: true,
      trackingCarrier: true,
      trackingNumber: true,
      trackingUrl: true,
      shippedAt: true,
      adminNote: true
    }
  });

  const shipmentChanged =
    order.trackingCarrier !== updatedOrder.trackingCarrier ||
    order.trackingNumber !== updatedOrder.trackingNumber ||
    order.trackingUrl !== updatedOrder.trackingUrl ||
    order.shippedAt?.getTime() !== updatedOrder.shippedAt?.getTime();

  if (shipmentChanged && (updatedOrder.trackingCarrier || updatedOrder.trackingNumber || updatedOrder.trackingUrl || updatedOrder.shippedAt)) {
    const customerEmail = shipmentUpdatedEmail({
      siteName: (await getSiteSettings()).frontendSiteName,
      orderNumber: updatedOrder.orderNumber,
      carrier: updatedOrder.trackingCarrier || "",
      trackingNumber: updatedOrder.trackingNumber || "",
      trackingUrl: updatedOrder.trackingUrl || "",
      shippedAt: updatedOrder.shippedAt ? formatOrderDate(updatedOrder.shippedAt, "en") : "",
      orderUrl: storefrontUrl(`/account/orders/${updatedOrder.id}`)
    });
    await notifyCustomer("shipment_updated", {
      to: updatedOrder.email,
      ...customerEmail
    });
  }

  await writeAuditLog({
    action: "update_shipping_info",
    entityType: "order",
    entityId: updatedOrder.id,
    entityLabel: updatedOrder.orderNumber,
    before: {
      adminNote: order.adminNote,
      trackingCarrier: order.trackingCarrier,
      trackingNumber: order.trackingNumber,
      trackingUrl: order.trackingUrl,
      shippedAt: order.shippedAt
    },
    after: {
      adminNote: updatedOrder.adminNote,
      trackingCarrier: updatedOrder.trackingCarrier,
      trackingNumber: updatedOrder.trackingNumber,
      trackingUrl: updatedOrder.trackingUrl,
      shippedAt: updatedOrder.shippedAt
    }
  });

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/account/orders");

  redirect(orderDetailPath(id, returnTo, { saved: "management" }));
}

export async function deleteAdminOrder(formData: FormData) {
  const adminSession = await requireSuperAdmin("/admin/orders");

  const returnTo = returnToFrom(formData);
  const id = text(formData.get("id"));
  if (!id) {
    redirect(ordersErrorPath(returnTo, "invalid_fields"));
  }

  const auditContext = await captureAuditRequestContext();
  const result = await prisma.$transaction(async (tx) => {
    const lockedOrder = await lockOrderForUpdate(tx, id);
    if (!lockedOrder) return { outcome: "not_found" as const };
    if (lockedOrder.deletedAt) return { outcome: "already_deleted" as const };
    if (!canMoveOrderToTrash(lockedOrder)) {
      return {
        outcome: lockedOrder.paymentStatus === "paid"
          ? "payment_completed_during_action" as const
          : "order_not_archivable" as const
      };
    }

    const deletedAt = new Date();
    await tx.order.update({ where: { id }, data: { deletedAt } });
    if (lockedOrder.paymentStatus !== "paid") {
      await releaseOrderCouponReservation({
        client: tx,
        orderId: id,
        reason: "deleted",
        source: "admin_order_trash"
      });
    }
    await tx.auditLog.create({
      data: {
        actorUserId: adminSession.user.id,
        actorEmail: adminSession.user.email,
        actorRole: adminSession.user.role,
        action: "move_order_to_trash",
        entityType: "order",
        entityId: lockedOrder.id,
        entityLabel: lockedOrder.orderNumber,
        beforeJson: { deletedAt: null },
        afterJson: { deletedAt: deletedAt.toISOString() },
        ipAddress: auditContext.ipAddress,
        userAgent: auditContext.userAgent,
        path: auditContext.path
      }
    });
    return { outcome: "deleted" as const };
  });

  if (result.outcome !== "deleted") {
    redirect(ordersErrorPath(returnTo, result.outcome));
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/account/orders");
  revalidatePath(`/account/orders/${id}`);

  redirect(withAdminOrdersFeedback(returnTo, "trashedSuccess", "1"));
}

export async function restoreAdminOrder(formData: FormData) {
  await requireSuperAdmin("/admin/orders");

  const returnTo = returnToFrom(formData);
  const id = text(formData.get("id"));
  if (!id) redirect(ordersErrorPath(returnTo, "invalid_fields"));

  const order = await prisma.order.findUnique({
    where: { id },
    select: { id: true, orderNumber: true, deletedAt: true }
  });
  if (!order) redirect(ordersErrorPath(returnTo, "not_found"));

  if (order.deletedAt) {
    await prisma.order.update({ where: { id }, data: { deletedAt: null } });
    await writeAuditLog({
      action: "restore_order",
      entityType: "order",
      entityId: order.id,
      entityLabel: order.orderNumber,
      before: { deletedAt: order.deletedAt },
      after: { deletedAt: null }
    });
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/account/orders");
  revalidatePath(`/account/orders/${id}`);
  redirect(withAdminOrdersFeedback(returnTo, "restoredSuccess", "1"));
}

export async function updateAdminOrderItemFulfillment(formData: FormData) {
  await requireSuperAdmin("/admin/orders");

  const returnTo = returnToFrom(formData);
  const id = text(formData.get("id"));
  const itemId = text(formData.get("itemId"));
  const fulfillmentType = text(formData.get("fulfillmentType"));

  if (!id || !itemId) {
    redirect(id ? orderDetailPath(id, returnTo, { error: "invalid_fields" }) : ordersErrorPath(returnTo, "invalid_fields"));
  }

  const item = await prisma.orderItem.findFirst({
    where: {
      id: itemId,
      orderId: id
    },
    include: {
      order: {
        select: {
          id: true,
          orderNumber: true,
          deletedAt: true
        }
      }
    }
  });

  if (!item) {
    redirect(orderDetailPath(id, returnTo, { error: "not_found" }));
  }

  if (item.order.deletedAt) {
    redirect(orderDetailPath(id, returnTo, { error: "deleted_order" }));
  }

  if (fulfillmentType === "digital") {
    const digitalDeliveryStatus = text(formData.get("digitalDeliveryStatus"));
    if (!isDigitalDeliveryStatus(digitalDeliveryStatus)) {
      redirect(orderDetailPath(id, returnTo, { error: "invalid_fulfillment" }));
    }

    await prisma.orderItem.update({
      where: { id: itemId },
      data: {
        digitalDeliveryStatus,
        digitalDownloadUrl: text(formData.get("digitalDownloadUrl")) || null,
        digitalLicenseKey: text(formData.get("digitalLicenseKey")) || null,
        digitalExpiresAt: readDateTime(text(formData.get("digitalExpiresAt"))),
        digitalDeliveredAt: readDateTime(text(formData.get("digitalDeliveredAt"))),
        digitalDeliveryNote: text(formData.get("digitalDeliveryNote")) || null
      }
    });

    await writeAuditLog({
      action: "update_order_item_fulfillment",
      entityType: "order_item",
      entityId: itemId,
      entityLabel: item.productName,
      before: {
        orderId: id,
        orderNumber: item.order.orderNumber,
        digitalDeliveryStatus: item.digitalDeliveryStatus,
        digitalDownloadUrl: item.digitalDownloadUrl,
        digitalLicenseKey: item.digitalLicenseKey,
        digitalDeliveredAt: item.digitalDeliveredAt
      },
      after: {
        orderId: id,
        orderNumber: item.order.orderNumber,
        digitalDeliveryStatus,
        digitalDownloadUrl: text(formData.get("digitalDownloadUrl")) || null,
        digitalLicenseKey: text(formData.get("digitalLicenseKey")) || null,
        digitalDeliveredAt: readDateTime(text(formData.get("digitalDeliveredAt")))
      }
    });
  } else if (fulfillmentType === "service") {
    const serviceStatus = text(formData.get("serviceStatus"));
    if (!isServiceStatus(serviceStatus)) {
      redirect(orderDetailPath(id, returnTo, { error: "invalid_fulfillment" }));
    }

    await prisma.orderItem.update({
      where: { id: itemId },
      data: {
        serviceStatus,
        serviceScheduledAt: readDateTime(text(formData.get("serviceScheduledAt"))),
        serviceCompletedAt: readDateTime(text(formData.get("serviceCompletedAt"))),
        serviceNote: text(formData.get("serviceNote")) || null
      }
    });

    await writeAuditLog({
      action: "update_order_item_fulfillment",
      entityType: "order_item",
      entityId: itemId,
      entityLabel: item.productName,
      before: {
        orderId: id,
        orderNumber: item.order.orderNumber,
        serviceStatus: item.serviceStatus,
        serviceScheduledAt: item.serviceScheduledAt,
        serviceCompletedAt: item.serviceCompletedAt
      },
      after: {
        orderId: id,
        orderNumber: item.order.orderNumber,
        serviceStatus,
        serviceScheduledAt: readDateTime(text(formData.get("serviceScheduledAt"))),
        serviceCompletedAt: readDateTime(text(formData.get("serviceCompletedAt")))
      }
    });
  } else {
    redirect(orderDetailPath(id, returnTo, { error: "invalid_fulfillment" }));
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/account/orders");

  redirect(orderDetailPath(id, returnTo, { saved: fulfillmentType }));
}

export async function reviewManualPaymentProof(formData: FormData) {
  await requireSuperAdmin("/admin/orders");

  const returnTo = returnToFrom(formData);
  const id = text(formData.get("id"));
  const decision = text(formData.get("decision"));
  const paymentReviewNote = text(formData.get("paymentReviewNote"));

  if (!id || (decision !== "approved" && decision !== "rejected")) {
    redirect(id ? orderDetailPath(id, returnTo, { error: "invalid_payment_review" }) : ordersErrorPath(returnTo, "invalid_fields"));
  }

  const order = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      orderNumber: true,
      email: true,
      name: true,
      currency: true,
      totalAmount: true,
      paymentProvider: true,
      paymentReference: true,
      paymentProofImageUrl: true,
      paymentReviewStatus: true,
      paymentStatus: true,
      deletedAt: true
    }
  });

  if (!order) {
    redirect(ordersErrorPath(returnTo, "not_found"));
  }

  if (order.deletedAt) {
    redirect(orderDetailPath(id, returnTo, { error: "deleted_order" }));
  }

  if (!order.paymentProofImageUrl || order.paymentReviewStatus !== "submitted") {
    redirect(orderDetailPath(id, returnTo, { error: "missing_payment_proof" }));
  }

  if (
    order.paymentReference !== "manual_qr" ||
    (order.paymentProvider !== "alipay" && order.paymentProvider !== "wechat_pay")
  ) {
    redirect(orderDetailPath(id, returnTo, { error: "invalid_payment_review" }));
  }

  const now = new Date();
  const isApproved = decision === "approved";

  const reviewResult = await prisma.$transaction(async (tx) => {
    const previousOrder = await lockOrderForUpdate(tx, id);
    if (!previousOrder || previousOrder.paymentReviewStatus !== "submitted") {
      return { changed: false as const, previousOrder };
    }

    if (isApproved) {
      const paidResult = await transitionOrderToPaidInTransaction({
        client: tx,
        orderId: id,
        source: `${order.paymentProvider ?? "manual_qr"}_proof_approved`,
        provider: order.paymentProvider,
        reference: order.paymentReference,
        orderUpdates: {
          paymentReviewStatus: "approved",
          paymentReviewedAt: now,
          paymentReviewNote: paymentReviewNote || null
        },
        restoreDeletedOrder: true,
        now
      });
      if (paidResult.changed) {
        return {
          changed: true as const,
          previousOrder,
          paymentStatusChanged: true as const,
          restoredFromTrash: paidResult.restoredFromTrash,
          previousDeletedAt: paidResult.previousDeletedAt,
          couponLatePayment: paidResult.couponLatePayment
        };
      }

      await tx.order.update({
        where: { id },
        data: {
          paymentReviewStatus: "approved",
          paymentReviewedAt: now,
          paymentReviewNote: paymentReviewNote || null
        }
      });
      return {
        changed: true as const,
        previousOrder,
        paymentStatusChanged: false as const,
        restoredFromTrash: false,
        previousDeletedAt: null,
        couponLatePayment: false
      };
    }

    if (previousOrder.paymentStatus === "paid") {
      return { changed: false as const, previousOrder };
    }
    await tx.order.update({
      where: { id },
      data: {
        paymentReviewStatus: "rejected",
        paymentReviewedAt: now,
        paymentReviewNote: paymentReviewNote || null,
        paymentStatus: "unpaid",
        paidAt: null
      }
    });
    return {
      changed: true as const,
      previousOrder,
      paymentStatusChanged: false as const,
      restoredFromTrash: false,
      previousDeletedAt: null,
      couponLatePayment: false
    };
  });

  if (!reviewResult.changed) {
    redirect(orderDetailPath(id, returnTo, { saved: isApproved ? "payment_approved" : "payment_rejected" }));
  }

  if (!isApproved || reviewResult.paymentStatusChanged) {
    const customerEmail = paymentStatusUpdatedEmail({
      siteName: (await getSiteSettings()).frontendSiteName,
      orderNumber: order.orderNumber,
      paymentStatus: isApproved ? "Paid" : "Payment proof rejected",
      orderUrl: storefrontUrl(`/account/orders/${order.id}`)
    });
    await notifyCustomer("payment_status_changed", {
      to: order.email,
      ...customerEmail
    });

    await notifyAdmin("payment_status_changed", {
      subject: isApproved ? `付款已確認：${order.orderNumber}` : `付款憑證已拒絕：${order.orderNumber}`,
      text: [
        isApproved ? "✅ 付款已確認" : "❌ 付款憑證已拒絕",
        "",
        `订单号：${order.orderNumber}`,
        `金額：${formatOrderAmount(order.totalAmount, order.currency, "zh")}`,
        `支付方式：${paymentProviderLabel(order.paymentProvider)}`,
        `客戶：${order.name} <${order.email}>`,
        paymentReviewNote ? `審核備註：${paymentReviewNote}` : "",
        "",
        `後台查看：${adminUrl(`/admin/orders/${order.id}`)}`
      ].filter(Boolean).join("\n")
    });
  }
  if (reviewResult.restoredFromTrash && reviewResult.previousDeletedAt) {
    await notifyRestoredOrderPayment({
      orderId: id,
      provider: order.paymentProvider,
      reference: order.paymentReference,
      previousDeletedAt: reviewResult.previousDeletedAt,
      previousStatus: reviewResult.previousOrder.status,
      couponLatePayment: reviewResult.couponLatePayment
    });
  }

  await writeAuditLog({
    action: isApproved ? "approve_payment_proof" : "reject_payment_proof",
    entityType: "order",
    entityId: order.id,
    entityLabel: order.orderNumber,
    before: {
      paymentReviewStatus: reviewResult.previousOrder.paymentReviewStatus,
      paymentStatus: reviewResult.previousOrder.paymentStatus
    },
    after: {
      paymentReviewStatus: decision,
      paymentStatus: isApproved ? "paid" : "unpaid"
    },
    metadata: {
      paymentProvider: order.paymentProvider,
      paymentReference: order.paymentReference,
      hasReviewNote: Boolean(paymentReviewNote),
      restoredFromTrash: reviewResult.restoredFromTrash,
      previousDeletedAt: reviewResult.previousDeletedAt
    }
  });

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/account/orders");
  revalidatePath(`/account/orders/${id}`);

  redirect(orderDetailPath(id, returnTo, { saved: isApproved ? "payment_approved" : "payment_rejected" }));
}

export async function markOrderPaidManually(formData: FormData) {
  await requireSuperAdmin("/admin/orders");

  const returnTo = returnToFrom(formData);
  const id = text(formData.get("id"));
  const adminNote = text(formData.get("adminNote"));

  if (!id) {
    redirect(ordersErrorPath(returnTo, "invalid_fields"));
  }

  const order = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      orderNumber: true,
      email: true,
      name: true,
      currency: true,
      totalAmount: true,
      status: true,
      paymentStatus: true,
      paymentProvider: true,
      paymentReference: true,
      paidAt: true,
      adminNote: true,
      paymentReviewStatus: true,
      deletedAt: true
    }
  });

  if (!order) {
    redirect(ordersErrorPath(returnTo, "not_found"));
  }

  if (order.deletedAt) {
    redirect(orderDetailPath(id, returnTo, { error: "deleted_order" }));
  }

  if (order.paymentStatus === "paid") {
    redirect(orderDetailPath(id, returnTo, { saved: "manual_paid" }));
  }

  const now = new Date();
  const nextStatus = order.status === "pending" ? "confirmed" : order.status;
  const nextAdminNote = adminNote
    ? [order.adminNote, `手動確認收款：${adminNote}`].filter(Boolean).join("\n\n")
    : order.adminNote;

  const paidResult = await prisma.$transaction((tx) => transitionOrderToPaidInTransaction({
    client: tx,
    orderId: id,
    source: "admin_manual_paid",
    provider: order.paymentProvider,
    reference: order.paymentReference,
    orderUpdates: {
      status: nextStatus,
      paymentReviewStatus: "approved",
      paymentReviewedAt: now,
      adminNote: nextAdminNote || null
    },
    restoreDeletedOrder: true,
    now
  }));

  if (!paidResult.changed) {
    redirect(orderDetailPath(id, returnTo, { saved: "manual_paid" }));
  }

  if (paidResult.restoredFromTrash && paidResult.previousDeletedAt && paidResult.previousOrder) {
    await notifyRestoredOrderPayment({
      orderId: id,
      provider: paidResult.order.paymentProvider,
      reference: paidResult.order.paymentReference,
      previousDeletedAt: paidResult.previousDeletedAt,
      previousStatus: paidResult.previousOrder.status,
      couponLatePayment: paidResult.couponLatePayment
    });
  }

  await writeAuditLog({
    action: "mark_order_paid_manually",
    entityType: "order",
    entityId: order.id,
    entityLabel: order.orderNumber,
    before: {
      status: order.status,
      paymentStatus: order.paymentStatus,
      paidAt: order.paidAt,
      paymentReviewStatus: order.paymentReviewStatus
    },
    after: {
      status: nextStatus,
      paymentStatus: "paid",
      paidAt: now,
      paymentReviewStatus: "approved",
      paymentReviewedAt: now
    },
    metadata: {
      paymentProvider: order.paymentProvider,
      paymentReference: order.paymentReference,
      hasAdminNote: Boolean(adminNote),
      restoredFromTrash: paidResult.restoredFromTrash,
      previousDeletedAt: paidResult.previousDeletedAt
    }
  });

  const customerEmail = paymentStatusUpdatedEmail({
    siteName: (await getSiteSettings()).frontendSiteName,
    orderNumber: order.orderNumber,
    paymentStatus: paymentStatusLabels.paid,
    orderUrl: storefrontUrl(`/account/orders/${order.id}`)
  });
  await notifyCustomer("payment_status_changed", {
    to: order.email,
    ...customerEmail
  });

  await notifyAdmin("payment_status_changed", {
    subject: `手動確認收款：${order.orderNumber}`,
    text: [
      "✅ 管理员已手动标记订单为已支付",
      "",
      `订单号：${order.orderNumber}`,
      `金額：${formatOrderAmount(order.totalAmount, order.currency, "zh")}`,
      `支付方式：${paymentProviderLabel(order.paymentProvider)}`,
      `客戶：${order.name} <${order.email}>`,
      adminNote ? `管理員備註：${adminNote}` : "",
      "",
      `後台查看：${adminUrl(`/admin/orders/${order.id}`)}`
    ].filter(Boolean).join("\n")
  });

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/account/orders");
  revalidatePath(`/account/orders/${id}`);

  redirect(orderDetailPath(id, returnTo, { saved: "manual_paid" }));
}
