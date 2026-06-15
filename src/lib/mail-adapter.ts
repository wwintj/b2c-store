import nodemailer from "nodemailer";
import { getMailConfig } from "@/lib/mail";

export type MailMessage = {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  from?: string;
};

export async function sendMail(message: MailMessage) {
  const config = getMailConfig();

  if (!config.user || !config.password || !config.from) {
    return {
      ok: false,
      error: "smtp_not_configured"
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: config.user,
        pass: config.password
      }
    });

    await transporter.sendMail({
      from: message.from || config.from,
      to: Array.isArray(message.to) ? message.to.join(",") : message.to,
      subject: message.subject,
      text: message.text,
      html: message.html
    });

    return {
      ok: true
    };
  } catch (error) {
    console.error("Email send failed", error instanceof Error ? error.message : "unknown_error");
    return {
      ok: false,
      error: "send_failed"
    };
  };
}
