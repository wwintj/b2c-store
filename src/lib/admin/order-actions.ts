"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  isOrderStatus,
  isPaymentStatus
} from "@/lib/admin/order-status";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function orderDetailPath(id: string, params?: Record<string, string>) {
  const query = new URLSearchParams(params).toString();
  return `/admin/orders/${id}${query ? `?${query}` : ""}`;
}

function ordersPath(params?: Record<string, string>) {
  const query = new URLSearchParams(params).toString();
  return `/admin/orders${query ? `?${query}` : ""}`;
}

function readDateTime(value: string) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function updateAdminOrderStatus(formData: FormData) {
  await requireSuperAdmin("/admin/orders");

  const id = text(formData.get("id"));
  const status = text(formData.get("status"));
  const paymentStatus = text(formData.get("paymentStatus"));

  if (!id || !isOrderStatus(status) || !isPaymentStatus(paymentStatus)) {
    redirect(id ? orderDetailPath(id, { error: "invalid_status" }) : "/admin/orders?error=invalid_status");
  }

  const order = await prisma.order.findUnique({
    where: { id },
    select: { id: true, deletedAt: true }
  });

  if (!order) {
    redirect("/admin/orders?error=not_found");
  }

  if (order.deletedAt) {
    redirect(orderDetailPath(id, { error: "deleted_order" }));
  }

  await prisma.order.update({
    where: { id },
    data: {
      status,
      paymentStatus
    }
  });

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/account/orders");

  redirect(orderDetailPath(id, { saved: "status" }));
}

export async function updateAdminOrderManagement(formData: FormData) {
  await requireSuperAdmin("/admin/orders");

  const id = text(formData.get("id"));
  const adminNote = text(formData.get("adminNote"));
  const trackingCarrier = text(formData.get("trackingCarrier"));
  const trackingNumber = text(formData.get("trackingNumber"));
  const trackingUrl = text(formData.get("trackingUrl"));
  const shippedAt = readDateTime(text(formData.get("shippedAt")));

  if (!id) {
    redirect("/admin/orders?error=invalid_fields");
  }

  const order = await prisma.order.findUnique({
    where: { id },
    select: { id: true, deletedAt: true }
  });

  if (!order) {
    redirect("/admin/orders?error=not_found");
  }

  if (order.deletedAt) {
    redirect(orderDetailPath(id, { error: "deleted_order" }));
  }

  await prisma.order.update({
    where: { id },
    data: {
      adminNote: adminNote || null,
      trackingCarrier: trackingCarrier || null,
      trackingNumber: trackingNumber || null,
      trackingUrl: trackingUrl || null,
      shippedAt
    }
  });

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/account/orders");

  redirect(orderDetailPath(id, { saved: "management" }));
}

export async function deleteAdminOrder(formData: FormData) {
  await requireSuperAdmin("/admin/orders");

  const id = text(formData.get("id"));
  if (!id) {
    redirect(ordersPath({ error: "invalid_fields" }));
  }

  const order = await prisma.order.findUnique({
    where: { id },
    select: { id: true, deletedAt: true }
  });

  if (!order) {
    redirect(ordersPath({ error: "not_found" }));
  }

  if (!order.deletedAt) {
    await prisma.order.update({
      where: { id },
      data: { deletedAt: new Date() }
    });
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/account/orders");

  redirect(ordersPath({ deletedSuccess: "1" }));
}
