"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function checkbox(value: FormDataEntryValue | null) {
  return value === "on" || value === "true";
}

async function requireCustomer(locale: Locale) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect(`${localePathFor("/login", locale)}?callbackUrl=${encodeURIComponent(localePathFor("/account/addresses", locale))}`);
  }

  return session.user.id;
}

function addressListPath(locale: Locale, params: Record<string, string> = {}) {
  const query = new URLSearchParams(params).toString();
  const base = localePathFor("/account/addresses", locale);
  return `${base}${query ? `?${query}` : ""}`;
}

function addressEditPath(locale: Locale, id: string, params: Record<string, string> = {}) {
  const query = new URLSearchParams(params).toString();
  const base = localePathFor(`/account/addresses/${id}`, locale);
  return `${base}${query ? `?${query}` : ""}`;
}

function readAddressForm(formData: FormData) {
  const label = text(formData.get("label"));
  const name = text(formData.get("name"));
  const phone = text(formData.get("phone"));
  const country = text(formData.get("country"));
  const state = text(formData.get("state"));
  const city = text(formData.get("city"));
  const addressLine1 = text(formData.get("addressLine1"));
  const addressLine2 = text(formData.get("addressLine2"));
  const postalCode = text(formData.get("postalCode"));

  if (!name || !phone || !country || !city || !addressLine1 || !postalCode) {
    throw new Error("missing_fields");
  }

  return {
    label: label || null,
    name,
    phone,
    country,
    state: state || null,
    city,
    addressLine1,
    addressLine2: addressLine2 || null,
    postalCode,
    isDefault: checkbox(formData.get("isDefault"))
  };
}

export async function createUserAddress(formData: FormData) {
  const locale = (text(formData.get("locale")) || "zh") as Locale;
  const userId = await requireCustomer(locale);
  const redirectTo = addressListPath(locale, { saved: "1" });

  try {
    const data = readAddressForm(formData);
    const existingCount = await prisma.userAddress.count({ where: { userId } });
    const shouldBeDefault = data.isDefault || existingCount === 0;

    await prisma.$transaction(async (tx) => {
      if (shouldBeDefault) {
        await tx.userAddress.updateMany({
          where: { userId },
          data: { isDefault: false }
        });
      }

      await tx.userAddress.create({
        data: {
          ...data,
          userId,
          isDefault: shouldBeDefault
        }
      });
    });

    revalidatePath(localePathFor("/account/addresses", locale));
  } catch (error) {
    const message = error instanceof Error ? error.message : "failed";
    redirect(`${localePathFor("/account/addresses/new", locale)}?error=${encodeURIComponent(message)}`);
  }

  redirect(redirectTo);
}

export async function updateUserAddress(formData: FormData) {
  const locale = (text(formData.get("locale")) || "zh") as Locale;
  const id = text(formData.get("id"));
  const userId = await requireCustomer(locale);
  const redirectTo = addressEditPath(locale, id, { saved: "1" });

  if (!id) {
    redirect(addressListPath(locale, { error: "not_found" }));
  }

  try {
    const data = readAddressForm(formData);
    const address = await prisma.userAddress.findFirst({
      where: { id, userId },
      select: { id: true }
    });

    if (!address) {
      throw new Error("not_found");
    }
    const addressCount = await prisma.userAddress.count({ where: { userId } });
    const shouldBeDefault = data.isDefault || addressCount === 1;

    await prisma.$transaction(async (tx) => {
      if (shouldBeDefault) {
        await tx.userAddress.updateMany({
          where: { userId },
          data: { isDefault: false }
        });
      }

      await tx.userAddress.update({
        where: { id },
        data: {
          ...data,
          isDefault: shouldBeDefault
        }
      });
    });

    revalidatePath(localePathFor("/account/addresses", locale));
    revalidatePath(localePathFor(`/account/addresses/${id}`, locale));
  } catch (error) {
    const message = error instanceof Error ? error.message : "failed";
    redirect(addressEditPath(locale, id, { error: message }));
  }

  redirect(redirectTo);
}

export async function deleteUserAddress(formData: FormData) {
  const locale = (text(formData.get("locale")) || "zh") as Locale;
  const id = text(formData.get("id"));
  const userId = await requireCustomer(locale);

  const address = await prisma.userAddress.findFirst({
    where: { id, userId },
    select: { id: true, isDefault: true }
  });

  if (!address) {
    redirect(addressListPath(locale, { error: "not_found" }));
  }

  await prisma.$transaction(async (tx) => {
    await tx.userAddress.delete({ where: { id } });
    if (address.isDefault) {
      const nextAddress = await tx.userAddress.findFirst({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        select: { id: true }
      });
      if (nextAddress) {
        await tx.userAddress.update({
          where: { id: nextAddress.id },
          data: { isDefault: true }
        });
      }
    }
  });

  revalidatePath(localePathFor("/account/addresses", locale));
  redirect(addressListPath(locale, { deleted: "1" }));
}

export async function setDefaultUserAddress(formData: FormData) {
  const locale = (text(formData.get("locale")) || "zh") as Locale;
  const id = text(formData.get("id"));
  const userId = await requireCustomer(locale);

  const address = await prisma.userAddress.findFirst({
    where: { id, userId },
    select: { id: true }
  });

  if (!address) {
    redirect(addressListPath(locale, { error: "not_found" }));
  }

  await prisma.$transaction(async (tx) => {
    await tx.userAddress.updateMany({
      where: { userId },
      data: { isDefault: false }
    });
    await tx.userAddress.update({
      where: { id },
      data: { isDefault: true }
    });
  });

  revalidatePath(localePathFor("/account/addresses", locale));
  redirect(addressListPath(locale, { saved: "default" }));
}
