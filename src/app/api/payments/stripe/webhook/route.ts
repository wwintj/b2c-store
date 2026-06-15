import { NextResponse } from "next/server";
import { markOrderPaid, verifyStripeSignature } from "@/lib/payment-service";
import { getPaymentSettings } from "@/lib/settings/payment-settings";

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
        metadata?: {
          orderId?: string;
        };
      };
    };
  };

  if (event.type === "checkout.session.completed") {
    const session = event.data?.object;
    const orderId = session?.metadata?.orderId;
    if (orderId && session?.id) {
      await markOrderPaid({
        orderId,
        provider: "stripe",
        reference: String(session.payment_intent || session.id)
      });
    }
  }

  return NextResponse.json({ received: true });
}
