import { getMailConfig } from "@/lib/mail";
import { sendMail } from "@/lib/mail-adapter";
import {
  getNotificationSettings,
  type NotificationSettings
} from "@/lib/settings/notification-settings";
import { getContactSettings } from "@/lib/settings/contact-settings";

type NotifyEvent =
  | "new_order"
  | "new_contact_message"
  | "new_user_registration"
  | "order_status_changed"
  | "payment_status_changed";

type NotifyPayload = {
  subject: string;
  text: string;
};

const eventSettingKey: Record<NotifyEvent, keyof NotificationSettings> = {
  new_order: "notifyNewOrder",
  new_contact_message: "notifyNewContactMessage",
  new_user_registration: "notifyNewUserRegistration",
  order_status_changed: "notifyOrderStatusChanged",
  payment_status_changed: "notifyPaymentStatusChanged"
};

function appUrl() {
  return (process.env.APP_URL || "https://ssrchina.com").replace(/\/+$/, "");
}

export function adminUrl(path: string) {
  return `${appUrl()}${path.startsWith("/") ? path : `/${path}`}`;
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

async function maybeSendAdminEmail(payload: NotifyPayload) {
  const [mailConfig, contactSettings] = await Promise.all([
    Promise.resolve(getMailConfig()),
    getContactSettings()
  ]);

  if (!contactSettings.notificationEnabled || !contactSettings.recipientEmail) {
    return;
  }

  if (!mailConfig.user || !mailConfig.from || !process.env.GMAIL_APP_PASSWORD) {
    return;
  }

  try {
    await sendMail({
      to: contactSettings.recipientEmail,
      subject: payload.subject,
      text: payload.text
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
      maybeSendAdminEmail(payload),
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
