import type { LeadNotificationEventKey } from "@/lib/settings/lead-notification-settings";

export type LeadNotificationKind =
  | "visitor_inquiry"
  | "product_inquiry"
  | "customer_ticket"
  | "customer_ticket_reply";

export function resolveLeadNotificationRule(
  event: LeadNotificationEventKey,
  notificationKind?: LeadNotificationKind
): LeadNotificationEventKey {
  if (event !== "new_message") return event;
  if (notificationKind === "customer_ticket") return "customer_ticket_created";
  if (notificationKind === "customer_ticket_reply") return "customer_ticket_reply";
  return "new_message";
}
