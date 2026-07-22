import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const leadNotificationSettingsKey = "lead_notification_settings";

export const leadNotificationEventKeys = [
  "new_message",
  "customer_ticket_created",
  "customer_ticket_reply",
  "high_priority",
  "status_changed",
  "priority_changed",
  "follow_up_note_created",
  "follow_up_note_updated",
  "follow_up_note_deleted",
  "message_deleted",
  "marked_spam"
] as const;

export type LeadNotificationEventKey = (typeof leadNotificationEventKeys)[number];

export type LeadNotificationSettings = {
  enabled: boolean;
  events: Record<LeadNotificationEventKey, boolean>;
};

export const defaultLeadNotificationSettings: LeadNotificationSettings = {
  enabled: true,
  events: {
    new_message: true,
    customer_ticket_created: true,
    customer_ticket_reply: true,
    high_priority: true,
    status_changed: false,
    priority_changed: false,
    follow_up_note_created: false,
    follow_up_note_updated: false,
    follow_up_note_deleted: false,
    message_deleted: false,
    marked_spam: false
  }
};

function readBoolean(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

export function normalizeLeadNotificationSettings(
  value: Prisma.JsonValue | LeadNotificationSettings | undefined
): LeadNotificationSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultLeadNotificationSettings;
  }

  const record = value as Record<string, unknown>;
  const events = record.events && typeof record.events === "object" && !Array.isArray(record.events)
    ? (record.events as Record<string, unknown>)
    : {};

  return {
    enabled: readBoolean(record.enabled, defaultLeadNotificationSettings.enabled),
    events: leadNotificationEventKeys.reduce((result, key) => {
      result[key] = readBoolean(events[key], defaultLeadNotificationSettings.events[key]);
      return result;
    }, {} as Record<LeadNotificationEventKey, boolean>)
  };
}

export async function getLeadNotificationSettings() {
  noStore();

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: leadNotificationSettingsKey }
    });

    return normalizeLeadNotificationSettings(setting?.value);
  } catch {
    return defaultLeadNotificationSettings;
  }
}

export async function saveLeadNotificationSettingsValue(settings: LeadNotificationSettings) {
  const normalized = normalizeLeadNotificationSettings(settings);

  await prisma.systemSetting.upsert({
    where: { key: leadNotificationSettingsKey },
    update: {
      value: normalized,
      description: "Controls visitor inquiry and customer ticket notification rules."
    },
    create: {
      key: leadNotificationSettingsKey,
      value: normalized,
      description: "Controls visitor inquiry and customer ticket notification rules."
    }
  });

  return normalized;
}
