"use server";

import { randomInt } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getSafeInternalCallbackUrl } from "@/lib/auth/safe-callback-url";
import { getCurrentCartId } from "@/lib/cart";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { validateCartInventory } from "@/lib/inventory";
import { adminUrl, notifyAdmin, notifyCustomer, storefrontUrl } from "@/lib/notifications";
import {
  adminNewOrderEmail,
  orderConfirmationEmail
} from "@/lib/notifications/email-templates";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";
import { getPaymentSettings } from "@/lib/settings/payment-settings";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getShippingSettings } from "@/lib/settings/shipping-settings";
import { getTaxSettings } from "@/lib/settings/tax-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";
import { calculateShipping } from "@/lib/shipping/calculate-shipping";
import { calculateTax } from "@/lib/tax/calculate-tax";
import {
  deletePaymentProofImage,
  savePaymentProofImage
} from "@/lib/uploads/payment-proof-storage";
import {
  normalizeCouponCode
} from "@/lib/coupons/coupon-service";
import {
  assertOrderCouponReservationPayable,
  createReservedCouponRedemption,
  reserveCouponForCheckout
} from "@/lib/coupons/coupon-lifecycle";
import { currencyDefinitions, getCurrencyConversionMultiplier, getProductPriceForCurrency, isCurrencyCode, minorToMajor } from "@/lib/currency";
import { getCurrencySettings, getCurrentCurrency } from "@/lib/settings/currency-settings";
import { lockOrderForUpdate } from "@/lib/payments/order-payment-transition";
import { resolvePaymentProofSubmission } from "@/lib/payments/order-state-write-policy";

type ProductTranslation = {
  locale: string;
  name: string;
};

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function readTranslation(translations: ProductTranslation[], locale: Locale) {
  return (
    translations.find((item) => item.locale === locale) ??
    translations.find((item) => item.locale === "zh") ??
    translations.find((item) => item.locale === "en") ??
    translations[0]
  );
}

function centsToDecimal(cents: bigint) {
  const zero = BigInt(0);
  const hundred = BigInt(100);
  const sign = cents < zero ? "-" : "";
  const absoluteCents = cents < zero ? -cents : cents;
  const whole = absoluteCents / hundred;
  const fraction = absoluteCents % hundred;

  return `${sign}${whole.toString()}.${fraction.toString().padStart(2, "0")}`;
}

function minorToDecimal(minor: bigint, currency: keyof typeof currencyDefinitions) {
  return minorToMajor(minor, currency).toFixed(currencyDefinitions[currency].precision);
}

function buildOrderNumber() {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return `ORD-${date}-${randomInt(100000, 999999)}`;
}

function orderProductType(type: string) {
  const value = type.toLowerCase();
  if (value === "digital" || value === "service") {
    return value;
  }

  return "physical";
}

function checkoutPath(locale: Locale, error: string) {
  return `${localePathFor("/checkout", locale)}?error=${encodeURIComponent(error)}`;
}

function safeReturnPath(value: string, locale: Locale, orderId: string) {
  // Rejects "/\evil.com", encoded slashes and protocols, which browsers can turn into off-site redirects.
  return getSafeInternalCallbackUrl(value, {
    allowAdmin: false,
    fallbackUrl: localePathFor(`/account/orders/${encodeURIComponent(orderId)}`, locale)
  });
}

function revalidateOrderPaths(locale: Locale, orderId?: string) {
  revalidatePath(localePathFor("/cart", locale));
  revalidatePath(localePathFor("/checkout", locale));
  revalidatePath(localePathFor("/checkout/payment", locale));
  revalidatePath(localePathFor("/account/orders", locale));
  if (orderId) {
    revalidatePath(localePathFor(`/account/orders/${orderId}`, locale));
  }
}

export async function createCheckoutOrder(formData: FormData) {
  const locale = (text(formData.get("locale")) || "zh") as Locale;
  const name = text(formData.get("name"));
  const email = text(formData.get("email")).toLowerCase();
  const phone = text(formData.get("phone"));
  const shippingCountry = text(formData.get("shippingCountry"));
  const shippingState = text(formData.get("shippingState"));
  const shippingCity = text(formData.get("shippingCity"));
  const shippingAddress = text(formData.get("shippingAddress"));
  const shippingAddressLine2 = text(formData.get("shippingAddressLine2"));
  const shippingZip = text(formData.get("shippingZip"));
  const customerNote = text(formData.get("customerNote"));
  const couponCode = normalizeCouponCode(text(formData.get("couponCode")));
  const saveAddress = formData.get("saveAddress") === "on";
  const setDefaultAddress = formData.get("setDefaultAddress") === "on";
  let redirectTo = "";

  if (!name || !email || !shippingCountry || !shippingCity || !shippingAddress) {
    redirect(checkoutPath(locale, "missing_fields"));
  }

  if (!isValidEmail(email)) {
    redirect(checkoutPath(locale, "invalid_email"));
  }

  if (!phone) {
    redirect(checkoutPath(locale, "missing_phone"));
  }

  if (!shippingZip) {
    redirect(checkoutPath(locale, "missing_postal_code"));
  }

  const cartSettings = await getCartSettings();
  if (!cartSettings.enabled) {
    redirect(checkoutPath(locale, "cart_disabled"));
  }

  const session = await auth();
  const cartId = await getCurrentCartId({
    userId: session?.user?.id,
    create: false
  });

  if (!cartId) {
    redirect(checkoutPath(locale, "empty_cart"));
  }

  const inventoryCheck = await validateCartInventory(prisma, cartId);
  if (!inventoryCheck.ok) {
    redirect(checkoutPath(locale, `stock:${inventoryCheck.productName}:${inventoryCheck.available}`));
  }

  const cartItems = await prisma.cartItem.findMany({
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
    orderBy: { createdAt: "asc" }
  });

  const activeItems = cartItems.filter((item) => item.product.status === "ACTIVE" && !item.product.deletedAt);
  if (!activeItems.length) {
    redirect(checkoutPath(locale, "empty_cart"));
  }

  const currencySettings = await getCurrencySettings();
  let currency = await getCurrentCurrency(currencySettings);
  const orderItems = activeItems.map((item) => {
    const baseUnitPriceCents = item.variant?.priceCents ?? item.product.basePriceCents;
    const priceResult = getProductPriceForCurrency({ basePriceCents: baseUnitPriceCents, metadata: item.product.metadata, currency, rates: currencySettings.rates });
    currency = priceResult.currency;
    const unitPriceCents = priceResult.amountMinor;
    const totalPriceCents = unitPriceCents * BigInt(item.quantity);
    const baseTotalPriceCents = baseUnitPriceCents * BigInt(item.quantity);
    const translation = readTranslation(item.product.translations, locale);

    return {
      productId: item.productId,
      productName: translation?.name ?? item.product.slug,
      productSlug: item.product.slug,
      productType: orderProductType(item.product.type),
      imageUrl: item.product.images[0]?.url ?? null,
      quantity: item.quantity,
      unitPrice: minorToDecimal(unitPriceCents, priceResult.currency),
      totalPrice: minorToDecimal(totalPriceCents, priceResult.currency),
      baseUnitPrice: centsToDecimal(baseUnitPriceCents),
      baseTotalPrice: centsToDecimal(baseTotalPriceCents),
      exchangeRate: priceResult.exchangeRate,
      priceSource: priceResult.source,
      totalPriceCents
    };
  });
  const subtotalCents = orderItems.reduce(
    (sum, item) => sum + item.totalPriceCents,
    BigInt(0)
  );
  const shippingSettings = await getShippingSettings();
  const shippingMultiplier = isCurrencyCode(shippingSettings.currency)
    ? getCurrencyConversionMultiplier(shippingSettings.currency, currency, currencySettings.rates)
    : 1;
  const shipping = calculateShipping({
    settings: shippingSettings,
    subtotalCents,
    shippingCountry,
    itemTypes: orderItems.map((item) => item.productType),
    currency,
    conversionMultiplier: shippingMultiplier || 1
  });
  const taxSettings = await getTaxSettings();
  const tax = calculateTax({
    settings: taxSettings,
    items: orderItems.map((item) => ({
      productType: item.productType,
      subtotalCents: item.totalPriceCents
    })),
    shippingCents: shipping.shippingCents,
    shippingCountry
  });
  const totalBeforeDiscountCents = subtotalCents + shipping.shippingCents + (
    tax.pricesIncludeTax ? BigInt(0) : tax.taxCents
  );

  try {
    const order = await prisma.$transaction(async (tx) => {
      // New-order lock order: Coupon -> CustomerUsage -> create Order -> Redemption.
      const coupon = couponCode
        ? await reserveCouponForCheckout({
            code: couponCode,
            userId: session?.user?.id,
            email,
            subtotalCents,
            currency,
            client: tx
          })
        : null;
      if (coupon && !coupon.valid) {
        throw new Error(`coupon:${coupon.error}`);
      }

      const discountCents = coupon?.valid ? coupon.discountCents : BigInt(0);
      const totalCents = totalBeforeDiscountCents - discountCents > BigInt(0)
        ? totalBeforeDiscountCents - discountCents
        : BigInt(0);
      const createdOrder = await tx.order.create({
        data: {
          orderNumber: buildOrderNumber(),
          userId: session?.user?.id ?? null,
          email,
          name,
          phone: phone || null,
          status: "pending",
          paymentStatus: "unpaid",
          currency,
          baseCurrency: "USD",
          exchangeRate: currencySettings.rates[currency] ?? 1,
          subtotalAmount: minorToDecimal(subtotalCents, currency),
          shippingAmount: minorToDecimal(shipping.shippingCents, currency),
          taxAmount: minorToDecimal(tax.taxCents, currency),
          discountAmount: minorToDecimal(discountCents, currency),
          couponCode: coupon?.valid ? coupon.code : null,
          totalAmount: minorToDecimal(totalCents, currency),
          shippingName: name,
          shippingPhone: phone || null,
          shippingCountry,
          shippingState: shippingState || null,
          shippingCity,
          shippingAddress: shippingAddressLine2 ? `${shippingAddress}, ${shippingAddressLine2}` : shippingAddress,
          shippingZip: shippingZip || null,
          customerNote: customerNote || null,
          items: {
            create: orderItems.map((item) => ({
              productId: item.productId,
              productName: item.productName,
              productSlug: item.productSlug,
              productType: item.productType,
              imageUrl: item.imageUrl,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              totalPrice: item.totalPrice,
              currency,
              baseCurrency: "USD",
              baseUnitPrice: item.baseUnitPrice,
              baseTotalPrice: item.baseTotalPrice,
              exchangeRate: item.exchangeRate,
              priceSource: item.priceSource
            }))
          }
        },
        select: {
          id: true,
          orderNumber: true,
          email: true,
          name: true,
          status: true,
          paymentStatus: true,
          currency: true,
          totalAmount: true,
          phone: true,
          createdAt: true
        }
      });

      if (coupon?.valid) {
        await createReservedCouponRedemption({
          client: tx,
          reservation: coupon,
          orderId: createdOrder.id,
          userId: session?.user?.id,
          email,
          amount: minorToDecimal(discountCents, currency)
        });
      }

      if (session?.user?.id && saveAddress) {
        const duplicate = await tx.userAddress.findFirst({
          where: {
            userId: session.user.id,
            name,
            phone,
            country: shippingCountry,
            state: shippingState || null,
            city: shippingCity,
            addressLine1: shippingAddress,
            addressLine2: shippingAddressLine2 || null,
            postalCode: shippingZip
          },
          select: { id: true }
        });
        const addressCount = await tx.userAddress.count({
          where: { userId: session.user.id }
        });
        const shouldBeDefault = setDefaultAddress || addressCount === 0;

        if (shouldBeDefault) {
          await tx.userAddress.updateMany({
            where: { userId: session.user.id },
            data: { isDefault: false }
          });
        }

        if (duplicate && shouldBeDefault) {
          await tx.userAddress.update({
            where: { id: duplicate.id },
            data: {
              isDefault: true
            }
          });
        } else if (!duplicate) {
          await tx.userAddress.create({
            data: {
              userId: session.user.id,
              name,
              phone,
              country: shippingCountry,
              state: shippingState || null,
              city: shippingCity,
              addressLine1: shippingAddress,
              addressLine2: shippingAddressLine2 || null,
              postalCode: shippingZip,
              isDefault: shouldBeDefault
            }
          });
        }
      }

      await tx.cartItem.deleteMany({
        where: { cartId }
      });

      return createdOrder;
    });

    revalidateOrderPaths(locale, order.id);
    const orderAdminUrl = adminUrl(`/admin/orders/${order.id}`);
    const orderAccountUrl = storefrontUrl(localePathFor(`/account/orders/${order.id}`, locale));
    const emailItems = orderItems.map((item) => ({
      name: item.productName,
      quantity: item.quantity,
      unitPrice: formatOrderAmount(item.unitPrice, currency, "en"),
      totalPrice: formatOrderAmount(item.totalPrice, currency, "en")
    }));
    const customerEmail = orderConfirmationEmail({
      siteName: (await getSiteSettings()).frontendSiteName,
      orderNumber: order.orderNumber,
      customerName: order.name,
      createdAt: formatOrderDate(order.createdAt, "en"),
      items: emailItems,
      total: formatOrderAmount(order.totalAmount, order.currency, "en"),
      status: order.status,
      paymentStatus: order.paymentStatus,
      orderUrl: orderAccountUrl
    });
    const adminEmail = adminNewOrderEmail({
      siteName: (await getSiteSettings()).frontendSiteName,
      orderNumber: order.orderNumber,
      customerName: order.name,
      email: order.email,
      phone: order.phone || "",
      total: formatOrderAmount(order.totalAmount, order.currency, "en"),
      adminUrl: orderAdminUrl
    });

    await notifyCustomer("new_order", {
      to: order.email,
      ...customerEmail
    });
    await notifyAdmin("new_order", {
      subject: adminEmail.subject,
      text: [
        "🛒 收到新订单",
        "",
        `订单号：${order.orderNumber}`,
        `客户：${order.name}`,
        `邮箱：${order.email}`,
        `金额：${formatOrderAmount(order.totalAmount, order.currency, "zh")}`,
        `订单状态：${order.status}`,
        `支付状态：${order.paymentStatus}`,
        "",
        `后台查看：${orderAdminUrl}`
      ].join("\n"),
      html: adminEmail.html
    });
    redirectTo = `${localePathFor("/checkout/payment", locale)}?order=${encodeURIComponent(order.id)}`;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("coupon:")) {
      redirect(checkoutPath(locale, error.message.replace("coupon:", "")));
    }

    console.error("Failed to create checkout order", error);
    redirect(checkoutPath(locale, "failed"));
  }

  redirect(redirectTo);
}

export async function submitPaymentProof(formData: FormData) {
  const locale = (text(formData.get("locale")) || "zh") as Locale;
  const orderId = text(formData.get("orderId"));
  const note = text(formData.get("paymentProofNote"));
  const returnTo = text(formData.get("returnTo"));
  const proofImage = formData.get("paymentProofImage");

  if (!orderId) {
    redirect(localePathFor("/account/orders", locale));
  }

  const redirectBase = safeReturnPath(returnTo, locale, orderId);
  const redirectWith = (key: string): never => {
    redirect(`${redirectBase}${redirectBase.includes("?") ? "&" : "?"}${key}=1`);
    throw new Error("redirect");
  };

  const session = await auth();
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNumber: true,
      userId: true,
      email: true,
      name: true,
      currency: true,
      totalAmount: true,
      paymentStatus: true,
      paymentProvider: true,
      paymentReference: true,
      deletedAt: true
    }
  });

  if (!order || order.deletedAt) {
    redirectWith("proofNotFound");
  }

  const currentOrder = order as NonNullable<typeof order>;

  if (currentOrder.userId && currentOrder.userId !== session?.user?.id) {
    redirectWith("proofUnauthorized");
  }

  if (currentOrder.paymentStatus === "paid") {
    redirectWith("proofAlreadyPaid");
  }

  if (
    currentOrder.paymentReference !== "manual_qr" ||
    (currentOrder.paymentProvider !== "alipay" && currentOrder.paymentProvider !== "wechat_pay")
  ) {
    redirectWith("proofInvalidPayment");
  }

  const reservation = await assertOrderCouponReservationPayable({ orderId: currentOrder.id });
  if (!reservation.ok) {
    redirectWith("couponReservationExpired");
  }

  const paymentSettings = await getPaymentSettings();
  const proofMode = currentOrder.paymentProvider === "alipay"
    ? paymentSettings.alipay.paymentProofMode
    : paymentSettings.wechatPay.paymentProofMode;

  if (!(proofImage instanceof File) || proofImage.size <= 0) {
    if (proofMode !== "required") {
      redirectWith("proofSkipped");
    }

    redirectWith("proofMissingFile");
  }

  const paymentProofFile = proofImage as File;
  let uploadedProof: Awaited<ReturnType<typeof savePaymentProofImage>> | null = null;
  try {
    uploadedProof = await savePaymentProofImage(paymentProofFile);
  } catch (error) {
    const key = error instanceof Error && error.message === "file_too_large"
      ? "proofFileTooLarge"
      : "proofInvalidFile";
    redirectWith(key);
  }

  if (!uploadedProof) {
    redirectWith("proofInvalidFile");
  }

  const proofMetadata = uploadedProof!;
  const submission = await prisma.$transaction(async (tx) => {
    const lockedOrder = await lockOrderForUpdate(tx, currentOrder.id);
    if (!lockedOrder) return { outcome: "order_state_changed" as const, order: null };

    const state = resolvePaymentProofSubmission(lockedOrder);
    if (!state.allowed) return { outcome: state.error, order: null };

    const reservation = await assertOrderCouponReservationPayable({
      orderId: lockedOrder.id,
      client: tx
    });
    if (!reservation.ok) return { outcome: reservation.error, order: null };

    await tx.order.update({
      where: { id: lockedOrder.id },
      data: {
        paymentProofImageUrl: proofMetadata.url,
        paymentProofOriginalFileName: proofMetadata.originalFileName,
        paymentProofStoredFileName: proofMetadata.storedFileName,
        paymentProofMimeType: proofMetadata.mimeType,
        paymentProofSize: proofMetadata.size,
        paymentProofNote: note || null,
        paymentSubmittedAt: new Date(),
        paymentReviewStatus: "submitted",
        paymentReviewedAt: null,
        paymentReviewNote: null
      }
    });
    return { outcome: "submitted" as const, order: lockedOrder };
  }).catch((error) => {
    console.error("Failed to commit payment proof metadata", {
      orderId: currentOrder.id,
      name: error instanceof Error ? error.name : "UnknownError"
    });
    return { outcome: "write_failed" as const, order: null };
  });

  if (submission.outcome !== "submitted") {
    await deletePaymentProofImage(proofMetadata.url);
    const feedbackKey = submission.outcome === "coupon_reservation_expired"
      ? "couponReservationExpired"
      : submission.outcome === "invalid_payment_method"
        ? "proofInvalidPayment"
        : submission.outcome === "write_failed"
          ? "proofInvalidFile"
          : "proofOrderStateChanged";
    redirectWith(feedbackKey);
  }

  const committedOrder = submission.order;
  if (!committedOrder) {
    redirectWith("proofOrderStateChanged");
    throw new Error("unreachable_payment_proof_state");
  }

  const adminOrderUrl = adminUrl(`/admin/orders/${committedOrder.id}`);
  await notifyAdmin("payment_status_changed", {
    subject: `收到付款凭证：${committedOrder.orderNumber}`,
    text: [
      "💰 收到付款凭证",
      "",
      `订单号：${committedOrder.orderNumber}`,
      `支付方式：${committedOrder.paymentProvider === "alipay" ? "支付宝" : "微信支付"}`,
      `客户：${committedOrder.name} <${committedOrder.email}>`,
      `金额：${formatOrderAmount(committedOrder.totalAmount, committedOrder.currency, "zh")}`,
      "",
      `后台查看：${adminOrderUrl}`
    ].join("\n")
  });

  revalidateOrderPaths(locale, committedOrder.id);
  revalidatePath(`/admin/orders/${committedOrder.id}`);
  revalidatePath("/admin/orders");

  redirectWith("proofSubmitted");
}
