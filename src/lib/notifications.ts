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
  if (!botToken || !chatId) {
    return { ok: false, error: "missing_config" };
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          disable_web_page_preview: true
        })
      }
    );

    if (!response.ok) {
      return { ok: false, error: `telegram_${response.status}` };
    }

    const result = (await response.json().catch(() => null)) as { ok?: boolean } | null;
    return result?.ok === false ? { ok: false, error: "telegram_rejected" } : { ok: true };
  } catch {
    return { ok: false, error: "telegram_failed" };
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
