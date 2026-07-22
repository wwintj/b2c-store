import { NextResponse } from "next/server";
import { markOrderPaid, verifyStripeSignature } from "@/lib/payment-service";
import { getPaymentSettings } from "@/lib/settings/payment-settings";
import { prisma } from "@/lib/prisma";
import { gatewayPaymentMatchesOrder } from "@/lib/payments/payment-amount";

export async function POST(request: Request) {
  const settings = await getPaymentSettings();
  const signature = request.headers.get("stripe-signature") || "";
  const rawBody = await request.text();

  if (!settings.stripe.webhookSecret || !verifyStripeSignature(rawBody, signature, settings.stripe.webhookSecret)) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }

  const event = JSON.parse(rawBody) as {
    type?: string;
    data?: {
      object?: {
        id?: string;
        payment_intent?: string;
        payment_status?: string;
        status?: string;
        amount_total?: number;
        currency?: string;
        metadata?: {
          orderId?: string;
          orderNumber?: string;
        };
      };
    };
  };

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data?.object;
    const orderId = session?.metadata?.orderId;
    if (!orderId || !session?.id) {
      return NextResponse.json({ error: "missing_order_metadata" }, { status: 400 });
    }
    if (session.payment_status !== "paid" || session.status !== "complete") {
      return NextResponse.json({ received: true, ignored: "payment_not_paid" });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, orderNumber: true, currency: true, totalAmount: true, deletedAt: true }
    });
    const paymentMatch = order
      ? gatewayPaymentMatchesOrder({
          orderAmount: order.totalAmount,
          orderCurrency: order.currency,
          gatewayAmountMinor: session.amount_total,
          gatewayCurrency: session.currency
        })
      : { valid: false as const, reason: "order_not_found" as const };
    const orderNumberMatches = Boolean(order && session.metadata?.orderNumber === order.orderNumber);
    if (!paymentMatch.valid || !orderNumberMatches) {
      console.error("Stripe checkout session did not match the local order", {
        orderId,
        sessionId: session.id,
        reason: !orderNumberMatches ? "order_number_mismatch" : paymentMatch.reason
      });
      return NextResponse.json({ error: "payment_mismatch" }, { status: 400 });
    }

    const localResult = await markOrderPaid({
      orderId,
      provider: "stripe",
      reference: String(session.payment_intent || session.id),
      restoreDeletedOrder: true
    });
    if (!localResult.order || localResult.order.paymentStatus !== "paid") {
      console.error("Stripe payment passed validation but was not recorded locally", {
        orderId,
        sessionId: session.id
      });
      return NextResponse.json({ error: "payment_sync_failed" }, { status: 500 });
    }
  }

  return NextResponse.json({ received: true });
}
