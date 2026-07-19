import "server-only";

import { Prisma } from "@prisma/client";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { getClientIp, getUserAgent } from "@/lib/auth/request-info";
import { prisma } from "@/lib/prisma";
import { redactSensitive } from "@/lib/security/redact-sensitive";

export const highRiskAuditActions = new Set([
  "delete_order",
  "soft_delete_product",
  "restore_product",
  "mark_order_paid_manually",
  "sync_payment_review_status",
  "delete_product",
  "delete_user",
  "update_payment_status",
  "approve_payment_proof",
  "reject_payment_proof",
  "approve_review",
  "reject_review",
  "approve_review_follow_up",
  "reject_review_follow_up",
  "approve_review_edit_request",
  "reject_review_edit_request",
  "update_payment_settings",
  "update_stripe_settings",
  "update_paypal_settings",
  "update_alipay_settings",
  "update_wechat_pay_settings",
  "update_notification_settings",
  "update_lead_notification_settings",
  "update_seo_settings",
  "update_user_role",
  "reset_user_password"
]);

type AuditPayload = {
  action: string;
  entityType: string;
  entityId?: string | null;
  entityLabel?: string | null;
  before?: unknown;
  after?: unknown;
  metadata?: unknown;
  path?: string | null;
  actor?: {
    id?: string | null;
    email?: string | null;
    role?: string | null;
  };
};

function toJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined) {
    return undefined;
  }

  return redactSensitive(value) as Prisma.InputJsonValue;
}

export async function writeAuditLog(payload: AuditPayload): Promise<boolean> {
  try {
    const [session, requestHeaders] = await Promise.all([auth(), headers()]);
    const actor = payload.actor ?? {
      id: session?.user?.id,
      email: session?.user?.email,
      role: session?.user?.role
    };

    await prisma.auditLog.create({
      data: {
        actorUserId: actor.id ?? null,
        actorEmail: actor.email ?? null,
        actorRole: actor.role ?? null,
        action: payload.action,
        entityType: payload.entityType,
        entityId: payload.entityId ?? null,
        entityLabel: payload.entityLabel ?? null,
        beforeJson: toJson(payload.before),
        afterJson: toJson(payload.after),
        metadata: toJson(payload.metadata),
        ipAddress: getClientIp(requestHeaders),
        userAgent: getUserAgent(requestHeaders),
        path: payload.path ?? requestHeaders.get("x-invoke-path") ?? null
      }
    });
    return true;
  } catch (error) {
    const candidate = error && typeof error === "object"
      ? error as { name?: unknown; code?: unknown }
      : null;
    console.warn("Failed to write audit log", {
      name: typeof candidate?.name === "string" ? candidate.name : "UnknownError",
      code: typeof candidate?.code === "string" ? candidate.code : "unknown_error"
    });
    return false;
  }
}
