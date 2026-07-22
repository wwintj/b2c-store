import { currencyDefinitions, isCurrencyCode, type CurrencyCode } from "@/lib/currency";

export function decimalAmountToMinor(
  value: { toString(): string } | string,
  currency: string
): bigint | null {
  if (!isCurrencyCode(currency)) return null;
  const normalizedCurrency = currency.toUpperCase() as CurrencyCode;
  const precision = currencyDefinitions[normalizedCurrency].precision;
  const match = /^(\d+)(?:\.(\d+))?$/.exec(value.toString().trim());
  if (!match) return null;

  const whole = match[1];
  const fraction = match[2] ?? "";
  const retained = fraction.slice(0, precision).padEnd(precision, "0");
  const discarded = fraction.slice(precision);
  if (/[1-9]/.test(discarded)) return null;

  return BigInt(whole) * BigInt(10 ** precision) + BigInt(retained || "0");
}

export function gatewayPaymentMatchesOrder({
  orderAmount,
  orderCurrency,
  gatewayAmountMinor,
  gatewayCurrency
}: {
  orderAmount: { toString(): string } | string;
  orderCurrency: string;
  gatewayAmountMinor: bigint | number | string | null | undefined;
  gatewayCurrency: string | null | undefined;
}) {
  if (gatewayAmountMinor === null || gatewayAmountMinor === undefined || !gatewayCurrency) {
    return { valid: false as const, reason: "missing_amount_or_currency" as const };
  }
  if (gatewayCurrency.toUpperCase() !== orderCurrency.toUpperCase()) {
    return { valid: false as const, reason: "currency_mismatch" as const };
  }
  const expectedMinor = decimalAmountToMinor(orderAmount, orderCurrency);
  if (expectedMinor === null) {
    return { valid: false as const, reason: "unsupported_order_amount" as const };
  }
  let actualMinor: bigint;
  try {
    actualMinor = BigInt(gatewayAmountMinor);
  } catch {
    return { valid: false as const, reason: "invalid_gateway_amount" as const };
  }
  if (actualMinor !== expectedMinor) {
    return { valid: false as const, reason: "amount_mismatch" as const };
  }
  return { valid: true as const, expectedMinor };
}
