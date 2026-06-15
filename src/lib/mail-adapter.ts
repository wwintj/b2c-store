import nodemailer from "nodemailer";
import { getMailConfig } from "@/lib/mail";

export type MailMessage = {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  from?: string;
  smtp?: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    password: string;
  };
};

export async function sendMail(message: MailMessage) {
  const config = getMailConfig();
  const smtp = message.smtp;

  if (!smtp && (!config.user || !config.password || !config.from)) {
    return {
      ok: false,
      error: "smtp_not_configured"
    };
  }

  try {
    const transporter = smtp
      ? nodemailer.createTransport({
          host: smtp.host,
          port: smtp.port,
          secure: smtp.secure,
          auth: {
            user: smtp.user,
            pass: smtp.password
          }
        })
      : nodemailer.createTransport({
          service: "gmail",
          auth: {
            user: config.user,
            pass: config.password
          }
        });

    await transporter.sendMail({
      from: message.from || config.from || smtp?.user,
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
  }
}
