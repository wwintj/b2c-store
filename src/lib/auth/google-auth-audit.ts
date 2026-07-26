import { prisma } from "@/lib/prisma";

type GoogleAuditUser = {
  id?: string | null;
  email?: string | null;
  role?: string | null;
};

function safeErrorSummary(error: unknown) {
  const candidate =
    error && typeof error === "object"
      ? (error as { name?: unknown; code?: unknown })
      : null;

  return {
    name:
      typeof candidate?.name === "string" ? candidate.name : "UnknownError",
    code:
      typeof candidate?.code === "string"
        ? candidate.code
        : "unknown_error"
  };
}

async function recordGoogleAuditEvent(
  action:
    | "google_login_success"
    | "google_login_rejected"
    | "google_account_created"
    | "google_account_linked",
  user: GoogleAuditUser,
  metadata?: Record<string, string>
) {
  try {
    await prisma.auditLog.create({
      data: {
        actorUserId: user.id || null,
        actorEmail: user.email || null,
        actorRole: user.role || null,
        action,
        entityType: "user",
        entityId: user.id || null,
        entityLabel: user.email || null,
        metadata: {
          provider: "google",
          ...metadata
        },
        ipAddress: null,
        userAgent: null,
        path: "/api/auth/callback/google"
      }
    });
  } catch (error) {
    console.warn("Failed to write Google auth audit log", safeErrorSummary(error));
  }
}

export async function auditGoogleLoginRejected(
  email: string | null | undefined,
  reason: string
) {
  await recordGoogleAuditEvent("google_login_rejected", { email }, { reason });
}

export async function auditGoogleLoginSuccess(user: GoogleAuditUser) {
  await recordGoogleAuditEvent("google_login_success", user);
}

export async function auditGoogleAccountCreated(user: GoogleAuditUser) {
  await recordGoogleAuditEvent("google_account_created", user);
}

export async function auditGoogleAccountLinked(user: GoogleAuditUser) {
  await recordGoogleAuditEvent("google_account_linked", user);
}
