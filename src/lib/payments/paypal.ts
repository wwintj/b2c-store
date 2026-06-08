export function getPayPalConfig() {
  return {
    enabled: process.env.ENABLE_PAYPAL === "true",
    environment: process.env.PAYPAL_ENV ?? "sandbox",
    settlementCurrency: process.env.PAYPAL_SETTLEMENT_CURRENCY ?? "USD"
  };
}

// TODO: Add PayPal order creation, capture, and webhook handling later.
