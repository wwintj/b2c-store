"use server";

import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { defaultCartSettings } from "@/lib/settings/cart-settings";

export async function updateCartSettings(formData: FormData) {
  await requireSuperAdmin("/admin/cart-settings");

  const enabled = String(formData.get("enabled") ?? "") === "true";

  await prisma.systemSetting.upsert({
    where: {
      key: "cart_settings"
    },
    update: {
      value: {
        enabled
      },
      description: "Controls storefront cart, account, and price visibility."
    },
    create: {
      key: "cart_settings",
      value: {
        enabled
      },
      description: "Controls storefront cart, account, and price visibility."
    }
  });

  return {
    ok: true,
    enabled: typeof enabled === "boolean" ? enabled : defaultCartSettings.enabled
  };
}
