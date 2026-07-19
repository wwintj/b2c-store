import { randomUUID } from "crypto";
import { cookies } from "next/headers";
import type { Locale } from "@/i18n/routing";
import { formatMoneyFromMinor, getProductPriceForCurrency } from "@/lib/currency";
import { prisma } from "@/lib/prisma";
import { getCurrencySettings, getCurrentCurrency } from "@/lib/settings/currency-settings";

export const cartSessionCookieName = "b2c_cart_session";

const cartCookieMaxAge = 60 * 60 * 24 * 30;

type Translation = {
  locale: string;
  name: string;
  slug: string;
};

function readTranslation(translations: Translation[], locale: Locale = "zh") {
  return (
    translations.find((item) => item.locale === locale) ??
    translations.find((item) => item.locale === "zh") ??
    translations.find((item) => item.locale === "en") ??
    translations[0]
  );
}

export async function getCartSessionId({ create }: { create: boolean }) {
  const cookieStore = await cookies();
  const existing = cookieStore.get(cartSessionCookieName)?.value;

  if (existing || !create) {
    return existing || null;
  }

  const sessionId = randomUUID();
  cookieStore.set(cartSessionCookieName, sessionId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: cartCookieMaxAge
  });

  return sessionId;
}

export async function getCurrentCartId({
  userId,
  create = false
}: {
  userId?: string | null;
  create?: boolean;
}) {
  if (userId) {
    const cart = create
      ? await prisma.cart.upsert({
          where: { userId },
          create: { userId },
          update: {},
          select: { id: true }
        })
      : await prisma.cart.findUnique({
          where: { userId },
          select: { id: true }
        });

    return cart?.id ?? null;
  }

  const sessionId = await getCartSessionId({ create });
  if (!sessionId) {
    return null;
  }

  const cart = create
    ? await prisma.cart.upsert({
        where: { sessionId },
        create: { sessionId },
        update: {},
        select: { id: true }
      })
    : await prisma.cart.findUnique({
        where: { sessionId },
        select: { id: true }
      });

  return cart?.id ?? null;
}

export async function getCartItemCount(userId?: string | null) {
  const cartId = await getCurrentCartId({ userId, create: false });
  if (!cartId) {
    return 0;
  }

  const result = await prisma.cartItem.aggregate({
    where: { cartId },
    _sum: { quantity: true }
  });

  return result._sum.quantity ?? 0;
}

export async function getCartSummary({
  userId,
  locale = "zh"
}: {
  userId?: string | null;
  locale?: Locale;
}) {
  const currencySettings = await getCurrencySettings();
  const selectedCurrency = await getCurrentCurrency(currencySettings);
  const cartId = await getCurrentCartId({ userId, create: false });
  if (!cartId) {
    return {
      cartId: null,
      items: [],
      itemCount: 0,
      totalCents: BigInt(0),
      currency: selectedCurrency,
      formattedTotal: formatMoneyFromMinor(0, selectedCurrency, locale)
    };
  }

  const items = await prisma.cartItem.findMany({
    where: { cartId },
    include: {
      product: {
        include: {
          translations: true,
          images: {
            orderBy: { sortOrder: "asc" },
            take: 1
          }
        }
      },
      variant: true
    },
    orderBy: { createdAt: "desc" }
  });

  const visibleItems = items.filter((item) => item.product.status === "ACTIVE");
  let currency = selectedCurrency;
  const mappedItems = visibleItems.map((item) => {
    const priceResult = getProductPriceForCurrency({ basePriceCents: item.variant?.priceCents ?? item.product.basePriceCents, metadata: item.product.metadata, currency: selectedCurrency, rates: currencySettings.rates });
    const unitCents = priceResult.amountMinor;
    currency = priceResult.currency;
    const subtotalCents = unitCents * BigInt(item.quantity);
    const translation = readTranslation(item.product.translations, locale);

    return {
      id: item.id,
      productId: item.productId,
      slug: translation?.slug || item.product.slug,
      title: translation?.name ?? item.product.slug,
      productType: item.product.type.toLowerCase(),
      imageUrl: item.product.images[0]?.url ?? "",
      quantity: item.quantity,
      currency: priceResult.currency,
      unitPrice: formatMoneyFromMinor(unitCents, priceResult.currency, locale),
      subtotal: formatMoneyFromMinor(subtotalCents, priceResult.currency, locale),
      subtotalCents
    };
  });
  const totalCents = mappedItems.reduce(
    (sum, item) => sum + item.subtotalCents,
    BigInt(0)
  );
  const itemCount = mappedItems.reduce((sum, item) => sum + item.quantity, 0);

  return {
    cartId,
    items: mappedItems,
    itemCount,
    totalCents,
    currency,
    formattedTotal: formatMoneyFromMinor(totalCents, currency, locale)
  };
}
