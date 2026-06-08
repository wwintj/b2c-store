export function getStripeConfig() {
  return {
    enabled: process.env.ENABLE_STRIPE === "true",
    settlementCurrency: process.env.STRIPE_SETTLEMENT_CURRENCY ?? "USD"
  };
}

// TODO: Create Stripe Checkout sessions and webhook verification in a later phase.
