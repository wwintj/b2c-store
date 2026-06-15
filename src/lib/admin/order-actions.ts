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
    select: { id: true }
  });

  if (!order) {
    redirect("/admin/orders?error=not_found");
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
