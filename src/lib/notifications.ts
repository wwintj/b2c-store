import { getMailConfig } from "@/lib/mail";
import { sendMail } from "@/lib/mail-adapter";
import {
  getNotificationSettings,
  type NotificationSettings
} from "@/lib/settings/notification-settings";

type NotifyEvent =
  | "new_order"
  | "new_contact_message"
  | "new_user_registration"
  | "order_status_changed"
  | "payment_status_changed"
  | "shipment_updated";

type NotifyPayload = {
  subject: string;
  text: string;
  html?: string;
};

const eventSettingKey: Record<NotifyEvent, keyof NotificationSettings> = {
  new_order: "notifyNewOrder",
  new_contact_message: "notifyNewContactMessage",
  new_user_registration: "notifyNewUserRegistration",
  order_status_changed: "notifyOrderStatusChanged",
  payment_status_changed: "notifyPaymentStatusChanged",
  shipment_updated: "notifyOrderStatusChanged"
};

const emailEventSettingKey: Record<NotifyEvent, keyof NotificationSettings> = {
  new_order: "emailNotifyNewOrder",
  new_contact_message: "emailNotifyNewContactMessage",
  new_user_registration: "emailNotifyNewUserRegistration",
  order_status_changed: "emailNotifyOrderStatusChanged",
  payment_status_changed: "emailNotifyPaymentStatusChanged",
  shipment_updated: "emailNotifyShipmentUpdated"
};

function appUrl() {
  return (process.env.APP_URL || "https://ssrchina.com").replace(/\/+$/, "");
}

export function adminUrl(path: string) {
  return `${appUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export function storefrontUrl(path: string) {
  return `${appUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function parseEmailList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item && isEmail(item));
}

function formatFromAddress(settings: NotificationSettings) {
  const address = settings.emailFromAddress.trim();
  const name = settings.emailFromName.trim();

  if (!address) return undefined;
  return name ? `${name} <${address}>` : address;
}

export async function sendTelegramMessage({
  botToken,
  chatId,
  message
}: {
  botToken: string;
  chatId: string;
  message: string;
}): Promise<{ ok: boolean; error?: string }> {
  const trimmedBotToken = botToken.trim();
  const trimmedChatId = chatId.trim();
  const trimmedMessage = message.trim();

  if (!trimmedBotToken || !trimmedChatId) {
    return { ok: false, error: "missing_config" };
  }

  try {
    const body = new URLSearchParams({
      chat_id: trimmedChatId,
      text: trimmedMessage || "desinged by T",
      disable_web_page_preview: "true"
    });
    const response = await fetch(
      `https://api.telegram.org/bot${trimmedBotToken}/sendMessage`,
      {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        signal: AbortSignal.timeout(15000),
        body
      }
    );
    const result = (await response.json().catch(() => null)) as
      | { ok?: boolean; description?: string }
      | null;

    if (!response.ok) {
      return {
        ok: false,
        error: result?.description || `telegram_${response.status}`
      };
    }

    return result?.ok === false
      ? { ok: false, error: result.description || "telegram_rejected" }
      : { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error && error.name === "TimeoutError" ? "telegram_timeout" : "telegram_failed"
    };
  }
}

async function maybeSendAdminEmail(
  event: NotifyEvent,
  payload: NotifyPayload,
  settings: NotificationSettings
) {
  const mailConfig = getMailConfig();
  const recipients = parseEmailList(settings.adminNotificationEmail);

  if (!settings.emailEnabled || !settings[emailEventSettingKey[event]] || !recipients.length) {
    return;
  }

  if (!mailConfig.user || !mailConfig.from || !mailConfig.password) {
    return;
  }

  try {
    await sendMail({
      to: recipients,
      from: formatFromAddress(settings),
      subject: payload.subject,
      text: payload.text,
      html: payload.html
    });
  } catch (error) {
    console.error("Admin email notification failed", error);
  }
}

export async function notifyAdmin(event: NotifyEvent, payload: NotifyPayload) {
  try {
    const settings = await getNotificationSettings();
    if (!settings[eventSettingKey[event]]) {
      return;
    }

    await Promise.allSettled([
      maybeSendAdminEmail(event, payload, settings),
      settings.telegramEnabled
        ? sendTelegramMessage({
            botToken: settings.telegramBotToken,
            chatId: settings.telegramChatId,
            message: payload.text
          }).then((result) => {
            if (!result.ok) {
              console.error("Telegram notification failed", result.error);
            }
          })
        : Promise.resolve()
    ]);
  } catch (error) {
    console.error("Admin notification failed", error);
  }
}

export async function notifyCustomer(
  event: NotifyEvent,
  payload: NotifyPayload & { to: string }
) {
  try {
    const settings = await getNotificationSettings();
    const mailConfig = getMailConfig();
    const customerEventEnabled =
      event === "new_order" || event === "new_user_registration"
        ? true
        : settings[emailEventSettingKey[event]];

    if (!settings.emailEnabled || !customerEventEnabled) {
      return;
    }

    if (!isEmail(payload.to) || !mailConfig.user || !mailConfig.from || !mailConfig.password) {
      return;
    }

    const result = await sendMail({
      to: payload.to,
      from: formatFromAddress(settings),
      subject: payload.subject,
      text: payload.text,
      html: payload.html
    });

    if (!result.ok) {
      console.error("Customer email notification failed", result.error);
    }
  } catch (error) {
    console.error("Customer notification failed", error);
  }
}
