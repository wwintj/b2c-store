export const orderStatusOptions = [
  { value: "pending", label: "待处理" },
  { value: "confirmed", label: "已确认" },
  { value: "shipped", label: "已发货" },
  { value: "completed", label: "已完成" },
  { value: "cancelled", label: "已取消" }
] as const;

export const paymentStatusOptions = [
  { value: "unpaid", label: "未支付" },
  { value: "paid", label: "已支付" },
  { value: "refunded", label: "已退款" }
] as const;

export type OrderStatusValue = (typeof orderStatusOptions)[number]["value"];
export type PaymentStatusValue = (typeof paymentStatusOptions)[number]["value"];

export const orderStatusLabels = Object.fromEntries(
  orderStatusOptions.map((item) => [item.value, item.label])
) as Record<OrderStatusValue, string>;

export const paymentStatusLabels = Object.fromEntries(
  paymentStatusOptions.map((item) => [item.value, item.label])
) as Record<PaymentStatusValue, string>;

export function isOrderStatus(value: string): value is OrderStatusValue {
  return orderStatusOptions.some((item) => item.value === value);
}

export function isPaymentStatus(value: string): value is PaymentStatusValue {
  return paymentStatusOptions.some((item) => item.value === value);
}
