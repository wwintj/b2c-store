import { notifyAdmin, notifyCustomer, storefrontUrl } from "@/lib/notifications";
import { welcomeEmail } from "@/lib/notifications/email-templates";
import { getSiteSettings } from "@/lib/settings/site-settings";

type RegisteredCustomer = {
  id?: string;
  email: string;
  name: string | null;
  role: string;
  createdAt: Date;
};

function safeErrorSummary(error: unknown) {
  const candidate =
    error && typeof error === "object"
      ? (error as { name?: unknown; code?: unknown })
      : null;

  return {
    name:
      typeof candidate?.name === "string" ? candidate.name : "UnknownError",
    code:
      typeof candidate?.code === "string"
        ? candidate.code
        : "unknown_error"
  };
}

export async function sendCustomerRegistrationNotifications(
  user: RegisteredCustomer
) {
  try {
    const siteSettings = await getSiteSettings();
    const results = await Promise.allSettled([
      notifyCustomer("new_user_registration", {
        to: user.email,
        ...welcomeEmail({
          siteName: siteSettings.frontendSiteName,
          name: user.name || "",
          loginUrl: storefrontUrl("/login"),
          accountUrl: storefrontUrl("/account")
        })
      }),
      notifyAdmin("new_user_registration", {
        subject: `新用户注册：${user.email}`,
        text: [
          "👤 新用户注册",
          "",
          `姓名：${user.name || "-"}`,
          `邮箱：${user.email}`,
          `角色：${user.role}`,
          `注册时间：${user.createdAt.toISOString()}`
        ].join("\n")
      })
    ]);

    results.forEach((result) => {
      if (result.status === "rejected") {
        console.warn(
          "Customer registration notification failed",
          safeErrorSummary(result.reason)
        );
      }
    });
  } catch (error) {
    console.warn(
      "Customer registration notifications could not be prepared",
      safeErrorSummary(error)
    );
  }
}
