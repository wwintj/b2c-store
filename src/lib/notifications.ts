import { sendMail, type MailMessage } from "@/lib/mail-adapter";
import {
  getNotificationSettings,
  type NotificationSettings
} from "@/lib/settings/notification-settings";
import { getPublicSiteUrl } from "@/lib/site-url";

type NotifyEvent =
  | "new_order"
  | "new_contact_message"
  | "new_user_registration"
  | "new_product_review"
  | "order_status_changed"
  | "payment_status_changed"
  | "shipment_updated";

type NotifyPayload = {
  subject: string;
  text: string;
  html?: string;
};

export type NotificationChannelResult = {
  channel: "telegram" | "smtp" | "gmail";
  status: "sent" | "skipped" | "failed";
  message?: string;
  error?: string;
};

export type AdminNotificationResult = {
  attempted: boolean;
  results: NotificationChannelResult[];
};

const eventSettingKey: Record<NotifyEvent, keyof NotificationSettings> = {
  new_order: "notifyNewOrder",
  new_contact_message: "notifyNewContactMessage",
  new_user_registration: "notifyNewUserRegistration",
  new_product_review: "notifyNewProductReview",
  order_status_changed: "notifyOrderStatusChanged",
  payment_status_changed: "notifyPaymentStatusChanged",
  shipment_updated: "notifyShipmentUpdated"
};

const emailEventSettingKey: Record<NotifyEvent, keyof NotificationSettings> = {
  new_order: "emailNotifyNewOrder",
  new_contact_message: "emailNotifyNewContactMessage",
  new_user_registration: "emailNotifyNewUserRegistration",
  new_product_review: "emailNotifyNewProductReview",
  order_status_changed: "emailNotifyOrderStatusChanged",
  payment_status_changed: "emailNotifyPaymentStatusChanged",
  shipment_updated: "emailNotifyShipmentUpdated"
};

function appUrl() {
  return getPublicSiteUrl();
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

function base64Url(value: string) {
  return Buffer.from(value)
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

function htmlToText(html: string) {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function buildRawEmail(message: MailMessage, from: string) {
  const to = Array.isArray(message.to) ? message.to.join(", ") : message.to;
  const boundary = `b2c-${Date.now().toString(36)}`;
  const headers = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${message.subject}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`
  ];
  const text = message.text || (message.html ? htmlToText(message.html) : "");
  const html = message.html || `<p>${text}</p>`;

  return base64Url(
    [
      ...headers,
      "",
      `--${boundary}`,
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: 8bit",
      "",
      text,
      `--${boundary}`,
      "Content-Type: text/html; charset=UTF-8",
      "Content-Transfer-Encoding: 8bit",
      "",
      html,
      `--${boundary}--`,
      ""
    ].join("\r\n")
  );
}

async function sendGmailApiEmail(settings: NotificationSettings, message: MailMessage) {
  if (
    !settings.gmailClientId ||
    !settings.gmailClientSecret ||
    !settings.gmailRefreshToken ||
    !settings.gmailSenderEmail
  ) {
    return { ok: false, error: "gmail_not_configured" };
  }

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: settings.gmailClientId,
        client_secret: settings.gmailClientSecret,
        refresh_token: settings.gmailRefreshToken,
        grant_type: "refresh_token"
      })
    });
    const tokenPayload = (await tokenResponse.json().catch(() => null)) as
      | { access_token?: string; error_description?: string; error?: string }
      | null;

    if (!tokenResponse.ok || !tokenPayload?.access_token) {
      return { ok: false, error: tokenPayload?.error_description || tokenPayload?.error || "gmail_token_failed" };
    }

    const sendResponse = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: {
        authorization: `Bearer ${tokenPayload.access_token}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        raw: buildRawEmail(message, message.from || formatFromAddress(settings) || settings.gmailSenderEmail)
      })
    });
    const sendPayload = (await sendResponse.json().catch(() => null)) as
      | { error?: { message?: string } }
      | null;

    return sendResponse.ok
      ? { ok: true }
      : { ok: false, error: sendPayload?.error?.message || `gmail_${sendResponse.status}` };
  } catch {
    return { ok: false, error: "gmail_failed" };
  }
}

export async function sendConfiguredEmail(settings: NotificationSettings, message: MailMessage) {
  if (!settings.emailEnabled || settings.emailProvider === "disabled") {
    return { ok: false, error: "email_disabled" };
  }

  if (settings.emailProvider === "gmail_api") {
    return sendGmailApiEmail(settings, message);
  }

  const smtpFrom = formatFromAddress(settings) || undefined;
  const customSmtp =
    settings.smtpHost && settings.smtpUser && settings.smtpPassword
      ? {
          host: settings.smtpHost,
          port: Number(settings.smtpPort) || 465,
          secure: settings.smtpSecure,
          user: settings.smtpUser,
          password: settings.smtpPassword
        }
      : undefined;

  return sendMail({
    ...message,
    from: message.from || smtpFrom || settings.smtpUser || undefined,
    smtp: customSmtp
  });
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
): Promise<NotificationChannelResult> {
  const recipients = parseEmailList(settings.adminNotificationEmail);
  const channel = settings.emailProvider === "gmail_api" ? "gmail" : "smtp";

  if (!settings.emailEnabled || !settings[emailEventSettingKey[event]] || !recipients.length) {
    return {
      channel,
      status: "skipped",
      message: !settings.emailEnabled
        ? "email_disabled"
        : !settings[emailEventSettingKey[event]]
          ? "event_disabled"
          : "missing_recipients"
    };
  }

  const result = await sendConfiguredEmail(settings, {
    to: recipients,
    subject: payload.subject,
    text: payload.text,
    html: payload.html
  });

  if (!result.ok) {
    console.error("Admin email notification failed", result.error);
    return { channel, status: "failed", error: result.error || "email_failed" };
  }

  return { channel, status: "sent" };
}

export async function notifyAdmin(event: NotifyEvent, payload: NotifyPayload): Promise<AdminNotificationResult> {
  try {
    const settings = await getNotificationSettings();
    if (!settings[eventSettingKey[event]]) {
      return {
        attempted: false,
        results: [
          { channel: "telegram", status: "skipped", message: "event_disabled" },
          {
            channel: settings.emailProvider === "gmail_api" ? "gmail" : "smtp",
            status: "skipped",
            message: "event_disabled"
          }
        ]
      };
    }

    const results = await Promise.all([
      maybeSendAdminEmail(event, payload, settings),
      settings.telegramEnabled
        ? sendTelegramMessage({
            botToken: settings.telegramBotToken,
            chatId: settings.telegramChatId,
            message: payload.text
          }).then((result): NotificationChannelResult => {
            if (!result.ok) {
              console.error("Telegram notification failed", result.error);
              return { channel: "telegram", status: "failed", error: result.error || "telegram_failed" };
            }
            return { channel: "telegram", status: "sent" };
          })
        : Promise.resolve({ channel: "telegram", status: "skipped", message: "telegram_disabled" } satisfies NotificationChannelResult)
    ]);

    return {
      attempted: results.some((result) => result.status !== "skipped"),
      results
    };
  } catch (error) {
    console.error("Admin notification failed", error);
    return {
      attempted: true,
      results: [
        {
          channel: "telegram",
          status: "failed",
          error: error instanceof Error ? error.message : "notification_failed"
        }
      ]
    };
  }
}

export async function notifyCustomer(
  event: NotifyEvent,
  payload: NotifyPayload & { to: string }
) {
  try {
    const settings = await getNotificationSettings();
    const customerEventEnabled =
      event === "new_order" || event === "new_user_registration"
        ? true
        : settings[emailEventSettingKey[event]];

    if (!settings.emailEnabled || !customerEventEnabled) {
      return;
    }

    if (!isEmail(payload.to)) {
      return;
    }

    const result = await sendConfiguredEmail(settings, {
      to: payload.to,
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
