"use server";

import { Prisma } from "@prisma/client";
import { hashPassword } from "@/lib/auth/password";
import { notifyAdmin, notifyCustomer, storefrontUrl } from "@/lib/notifications";
import { welcomeEmail } from "@/lib/notifications/email-templates";
import { prisma } from "@/lib/prisma";
import { validatePasswordPolicy } from "@/lib/auth/password-policy";
import { getSiteSettings } from "@/lib/settings/site-settings";

export type RegisterCustomerErrorCode =
  | "invalid_email"
  | "password_too_short"
  | "password_too_long"
  | "password_blank"
  | "password_weak"
  | "password_mismatch"
  | "email_exists"
  | "registration_failed";

export type RegisterCustomerResult =
  | { ok: true; email: string }
  | { ok: false; code: RegisterCustomerErrorCode };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readField(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function registerCustomer(
  formData: FormData
): Promise<RegisterCustomerResult> {
  const name = readField(formData, "name");
  const email = readField(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!emailPattern.test(email)) {
    return { ok: false, code: "invalid_email" };
  }

  if (password !== confirmPassword) {
    return { ok: false, code: "password_mismatch" };
  }

  const passwordError = validatePasswordPolicy(password);
  if (passwordError) return { ok: false, code: passwordError };

  try {
    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true }
    });

    if (existingUser) {
      return { ok: false, code: "email_exists" };
    }

    const user = await prisma.user.create({
      data: {
        email,
        name: name || null,
        passwordHash: await hashPassword(password),
        role: "customer",
        status: "active"
      },
      select: {
        email: true,
        name: true,
        role: true,
        createdAt: true
      }
    });

    await notifyCustomer("new_user_registration", {
      to: user.email,
      ...welcomeEmail({
        siteName: (await getSiteSettings()).frontendSiteName,
        name: user.name || "",
        loginUrl: storefrontUrl("/login"),
        accountUrl: storefrontUrl("/account")
      })
    });

    await notifyAdmin("new_user_registration", {
      subject: `新用户注册：${user.email}`,
      text: [
        "👤 新用户注册",
        "",
        `姓名：${user.name || "-"}`,
        `邮箱：${user.email}`,
        `角色：${user.role}`,
        `注册时间：${user.createdAt.toISOString()}`
      ].join("\n")
    });

    return { ok: true, email };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { ok: false, code: "email_exists" };
    }

    console.error("Customer registration failed", error);
    return { ok: false, code: "registration_failed" };
  }
}
