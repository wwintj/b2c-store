import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type CartSettings = {
  enabled: boolean;
};

export const defaultCartSettings: CartSettings = {
  enabled: true
};

function normalizeCartSettings(value: Prisma.JsonValue | undefined): CartSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultCartSettings;
  }

  const record = value as Record<string, unknown>;

  return {
    enabled:
      typeof record.enabled === "boolean"
        ? record.enabled
        : defaultCartSettings.enabled
  };
}

export async function getCartSettings() {
  noStore();

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: {
        key: "cart_settings"
      }
    });

    return normalizeCartSettings(setting?.value);
  } catch {
    return defaultCartSettings;
  }
}
