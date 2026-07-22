export function resolvePaymentStatusWrite({
  currentPaymentStatus,
  requestedPaymentStatus
}: {
  currentPaymentStatus: string;
  requestedPaymentStatus: string;
}) {
  if (currentPaymentStatus === "paid" && requestedPaymentStatus !== "paid") {
    return { allowed: false as const, error: "paid_status_irreversible" as const };
  }

  return { allowed: true as const };
}

export function resolveManualQrSelection({
  deletedAt,
  paymentStatus
}: {
  deletedAt: Date | null;
  paymentStatus: string;
}) {
  if (deletedAt) return { allowed: false as const, error: "order_state_changed" as const };
  if (paymentStatus === "paid") return { allowed: false as const, error: "order_already_paid" as const };
  return { allowed: true as const };
}

export function resolvePaymentProofSubmission({
  deletedAt,
  paymentStatus,
  paymentProvider,
  paymentReference
}: {
  deletedAt: Date | null;
  paymentStatus: string;
  paymentProvider: string | null;
  paymentReference: string | null;
}) {
  if (deletedAt || paymentStatus === "paid") {
    return { allowed: false as const, error: "order_state_changed" as const };
  }
  if (
    paymentReference !== "manual_qr"
    || (paymentProvider !== "alipay" && paymentProvider !== "wechat_pay")
  ) {
    return { allowed: false as const, error: "invalid_payment_method" as const };
  }
  return { allowed: true as const };
}
