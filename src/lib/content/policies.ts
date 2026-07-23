import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import {
  cookiePolicyDefaultContent,
  cookiePolicyDefaultTitles
} from "@/lib/content/cookie-policy-defaults";

export type PolicyPageKey =
  | "privacy-policy"
  | "cookie-policy"
  | "terms-of-service"
  | "shipping-policy"
  | "refund-policy"
  | "payment-policy";

export type PolicyTranslationInput = {
  locale: Locale;
  title: string;
  slug: string;
  content: string;
  seoTitle?: string | null;
  focusKeyword?: string | null;
  metaDescription?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImageUrl?: string | null;
};

export type ResolvedPolicyPage = {
  key: PolicyPageKey;
  status: string;
  sortOrder: number;
  updatedAt: Date;
  translation: PolicyTranslationInput;
  hasExactLocaleTranslation: boolean;
};

type StaticPolicy = {
  key: PolicyPageKey;
  sortOrder: number;
  titles: Record<Locale, string>;
  description: string;
  sections: Array<{ title: string; body: string }>;
};

export const policyPageKeys: PolicyPageKey[] = [
  "privacy-policy",
  "cookie-policy",
  "terms-of-service",
  "shipping-policy",
  "refund-policy",
  "payment-policy"
];

export const policyTitleTranslations: Record<PolicyPageKey, Record<Locale, string>> = {
  "privacy-policy": {
    zh: "隐私政策",
    en: "Privacy Policy",
    es: "Política de privacidad",
    fr: "Politique de confidentialité",
    ru: "Политика конфиденциальности",
    ar: "سياسة الخصوصية"
  },
  "cookie-policy": {
    ...cookiePolicyDefaultTitles
  },
  "terms-of-service": {
    zh: "服务条款",
    en: "Terms of Service",
    es: "Términos del servicio",
    fr: "Conditions d’utilisation",
    ru: "Условия обслуживания",
    ar: "شروط الخدمة"
  },
  "shipping-policy": {
    zh: "运输政策",
    en: "Shipping Policy",
    es: "Política de envíos",
    fr: "Politique de livraison",
    ru: "Политика доставки",
    ar: "سياسة الشحن"
  },
  "refund-policy": {
    zh: "退款政策",
    en: "Refund Policy",
    es: "Política de reembolsos",
    fr: "Politique de remboursement",
    ru: "Политика возврата",
    ar: "سياسة الاسترداد"
  },
  "payment-policy": {
    zh: "支付政策",
    en: "Payment Policy",
    es: "Política de pagos",
    fr: "Politique de paiement",
    ru: "Политика оплаты",
    ar: "سياسة الدفع"
  }
};

export const staticPolicyPages: Record<PolicyPageKey, StaticPolicy> = {
  "privacy-policy": {
    key: "privacy-policy",
    sortOrder: 10,
    titles: policyTitleTranslations["privacy-policy"],
    description: "How we collect, use, retain, and protect information when you use our website and store.",
    sections: [
      {
        title: "What information we collect",
        body: "We may collect information you provide directly, such as your name, email address, phone number, shipping details, account information, contact form messages, and order details. We may also collect technical information such as IP address, browser type, device information, pages visited, and basic usage data."
      },
      {
        title: "How we use information",
        body: "We use information to operate the website, process orders, provide customer support, respond to inquiries, improve our services, prevent fraud, and comply with legal or operational requirements."
      },
      {
        title: "Cookies and analytics",
        body: "Our website may use cookies or similar technologies for essential site functions, account sessions, checkout, analytics, security, and performance. You can adjust cookie preferences in your browser, but some features may not work correctly without required cookies."
      },
      {
        title: "Order and payment information",
        body: "Order and payment-related information is used to process purchases, confirm payment status, prevent abuse, and provide support. Payment details may be processed by third-party payment providers shown at checkout. We do not intentionally publish or expose private payment credentials."
      },
      {
        title: "Data retention",
        body: "We retain information for as long as reasonably necessary to provide services, maintain business records, resolve disputes, comply with applicable requirements, and protect the security of the store."
      },
      {
        title: "Contact information",
        body: "If you have questions about this Privacy Policy or want to contact us about your information, please use the contact details or contact form available on our Contact Us page."
      }
    ]
  },
  "cookie-policy": {
    key: "cookie-policy",
    sortOrder: 20,
    titles: policyTitleTranslations["cookie-policy"],
    description: "How this website uses necessary, analytics, and marketing cookies and how visitors manage consent.",
    sections: []
  },
  "terms-of-service": {
    key: "terms-of-service",
    sortOrder: 30,
    titles: policyTitleTranslations["terms-of-service"],
    description: "General terms for using this website, browsing products, creating accounts, and placing orders.",
    sections: [
      {
        title: "Website use",
        body: "You agree to use this website only for lawful purposes and in a way that does not interfere with the security, availability, or normal operation of the store."
      },
      {
        title: "Product information",
        body: "We aim to keep product information, images, pricing, and availability accurate, but errors or updates may occur. Product details may be changed or corrected without prior notice."
      },
      {
        title: "Orders and payment",
        body: "Orders are subject to acceptance, availability, payment confirmation, and any required review. Available payment methods are shown at checkout. We may contact you if additional information is required to process an order."
      },
      {
        title: "Account responsibility",
        body: "If you create an account, you are responsible for keeping your login information secure and for activity under your account. Please contact us promptly if you believe your account has been accessed without permission."
      },
      {
        title: "Limitation of liability",
        body: "To the extent permitted by applicable law, we are not responsible for indirect, incidental, or consequential losses arising from website use, delayed access, product availability changes, or third-party service interruptions."
      },
      {
        title: "Changes to terms",
        body: "We may update these Terms of Service from time to time. Continued use of the website after updates means you accept the revised terms."
      },
      {
        title: "Contact information",
        body: "If you have questions about these terms, please contact us through the Contact Us page."
      }
    ]
  },
  "shipping-policy": {
    key: "shipping-policy",
    sortOrder: 40,
    titles: policyTitleTranslations["shipping-policy"],
    description: "General information about order processing, shipping options, tracking, and delivery issues.",
    sections: [
      {
        title: "Order processing time",
        body: "Orders are typically reviewed and processed after order submission and payment confirmation where applicable. Processing time may vary depending on product availability, order volume, destination, and manual payment review."
      },
      {
        title: "Shipping methods",
        body: "Available shipping methods, if applicable, are shown during checkout or confirmed by our team. Some products or services may not require physical shipping."
      },
      {
        title: "Shipping regions",
        body: "Shipping availability may vary by destination, product type, carrier limitations, and local regulations. If we cannot ship to your address, we will contact you to discuss available options."
      },
      {
        title: "Tracking information",
        body: "When tracking information is available, it may be provided by email, account order details, or customer support after shipment has been arranged."
      },
      {
        title: "Delays and incorrect addresses",
        body: "Delivery may be delayed by customs, carrier issues, weather, incorrect address information, or other events outside our control. Please ensure your shipping address and contact information are accurate before placing an order."
      },
      {
        title: "Contact support",
        body: "If you have questions about shipping or need help with an order, please contact us through the Contact Us page."
      }
    ]
  },
  "refund-policy": {
    key: "refund-policy",
    sortOrder: 50,
    titles: policyTitleTranslations["refund-policy"],
    description: "General guidance about return and refund requests, eligibility, review, and timing.",
    sections: [
      {
        title: "Return and refund eligibility",
        body: "Refund or return eligibility depends on the product type, order status, payment status, condition of the item, and the reason for the request. Requests are reviewed case by case."
      },
      {
        title: "Non-returnable items",
        body: "Some items may not be returnable, including customized products, used or damaged items, digital goods after access or delivery, services already provided, clearance items, or products restricted by hygiene, safety, or legal requirements."
      },
      {
        title: "How to request a return/refund",
        body: "To request a return or refund, contact us with your order number, email address, reason for the request, and any relevant photos or details. We may ask for additional information before approving a request."
      },
      {
        title: "Inspection and approval",
        body: "Returned products may need to be inspected before a refund is approved. Approval is not guaranteed until the request and any returned item have been reviewed."
      },
      {
        title: "Refund timing",
        body: "Approved refunds are processed using an appropriate method based on the original payment method and operational requirements. Processing times may vary by payment provider or bank."
      },
      {
        title: "Contact support",
        body: "If you have questions about returns or refunds, please contact us through the Contact Us page."
      }
    ]
  },
  "payment-policy": {
    key: "payment-policy",
    sortOrder: 60,
    titles: policyTitleTranslations["payment-policy"],
    description: "General payment terms, payment confirmation, manual payment handling, currency, and security notes.",
    sections: [
      {
        title: "Accepted payment methods",
        body: "Available payment methods are shown at checkout and may vary by country, currency, order type, and store configuration. The store may support card payments, PayPal, manual payment, or QR-based payment methods when enabled."
      },
      {
        title: "Manual payment / QR payment",
        body: "If manual payment or QR payment is available at checkout, please follow the displayed instructions carefully. Orders using manual payment may remain pending until payment proof or payment confirmation has been reviewed."
      },
      {
        title: "Payment confirmation",
        body: "An order may require payment confirmation before processing begins. If payment information is incomplete or cannot be verified, we may contact you or place the order on hold."
      },
      {
        title: "Failed or pending payments",
        body: "If a payment fails, expires, or remains pending, the order may not be processed until payment is completed or verified. You may contact support if you are unsure about payment status."
      },
      {
        title: "Currency and pricing",
        body: "Product prices and checkout totals are shown in the currency configured for the store or payment method. Currency conversion fees, bank charges, or payment provider fees may be handled by your bank or payment provider."
      },
      {
        title: "Payment security",
        body: "Payment processing may be handled by third-party payment providers or by manual confirmation workflows. We do not ask customers to share sensitive card information through email or contact forms."
      },
      {
        title: "Contact support",
        body: "If you have questions about payment or need help with an order, please contact us through the Contact Us page."
      }
    ]
  }
};

function staticContentFor(policy: StaticPolicy) {
  return policy.sections.map((section) => `## ${section.title}\n\n${section.body}`).join("\n\n");
}

export function isPolicyPageKey(value: string): value is PolicyPageKey {
  return policyPageKeys.includes(value as PolicyPageKey);
}

function defaultTranslationFor(key: PolicyPageKey, locale: Locale): PolicyTranslationInput {
  const policy = staticPolicyPages[key];
  const title = policy.titles[locale] || policy.titles.en;
  const content = key === "cookie-policy" ? cookiePolicyDefaultContent[locale] : staticContentFor(policy);
  return {
    locale,
    title,
    slug: key,
    content,
    seoTitle: title,
    focusKeyword: title,
    metaDescription: policy.description,
    ogTitle: policy.titles[locale] || policy.titles.en,
    ogDescription: policy.description,
    ogImageUrl: ""
  };
}

export function fallbackPolicyPage(key: PolicyPageKey, locale: Locale): ResolvedPolicyPage {
  const policy = staticPolicyPages[key];
  return {
    key,
    status: "published",
    sortOrder: policy.sortOrder,
    updatedAt: new Date("2026-06-18T00:00:00.000Z"),
    translation: defaultTranslationFor(key, locale),
    hasExactLocaleTranslation: true
  };
}

export async function ensureDefaultPolicyPages() {
  noStore();

  const existingPages = await prisma.contentPage.findMany({
    where: {
      type: "policy",
      key: {
        in: policyPageKeys
      }
    },
    select: {
      id: true,
      key: true,
      translations: {
        select: { locale: true }
      }
    }
  });
  const pagesByKey = new Map(existingPages.map((page) => [page.key, page] as const));
  let createdPages = 0;
  let createdTranslations = 0;

  for (const key of policyPageKeys) {
    const policy = staticPolicyPages[key];
    const existingPage = pagesByKey.get(key);
    const existingLocales = new Set(existingPage?.translations.map((translation) => translation.locale) ?? []);
    let pageId = existingPage?.id;
    if (!pageId) {
      const createdPage = await prisma.contentPage.create({
        data: {
          type: "policy",
          key,
          status: "published",
          sortOrder: policy.sortOrder
        }
      });
      pageId = createdPage.id;
      createdPages += 1;
    }

    for (const locale of routing.locales) {
      const defaults = defaultTranslationFor(key, locale);
      await prisma.contentPageTranslation.upsert({
        where: {
          pageId_locale: {
            pageId,
            locale
          }
        },
        update: {},
        create: {
          pageId,
          locale,
          title: defaults.title,
          slug: defaults.slug,
          content: defaults.content,
          seoTitle: defaults.seoTitle,
          focusKeyword: defaults.focusKeyword,
          metaDescription: defaults.metaDescription,
          ogTitle: defaults.ogTitle,
          ogDescription: defaults.ogDescription,
          ogImageUrl: defaults.ogImageUrl
        }
      }).then((translation) => {
        if (!existingLocales.has(locale)) {
          createdTranslations += 1;
        }
        return translation;
      });
    }
  }

  return { createdPages, createdTranslations };
}

export async function getAdminPolicyPages() {
  noStore();

  return prisma.contentPage.findMany({
    where: {
      type: "policy",
      key: {
        in: policyPageKeys
      }
    },
    include: {
      translations: true
    },
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
  });
}

export async function getAdminPolicyPage(key: PolicyPageKey) {
  noStore();

  return prisma.contentPage.findUnique({
    where: { key },
    include: {
      translations: {
        orderBy: {
          locale: "asc"
        }
      }
    }
  });
}

function resolveTranslation(
  translations: PolicyTranslationInput[],
  locale: Locale,
  fallback: PolicyTranslationInput
) {
  return (
    translations.find((translation) => translation.locale === locale && translation.title && translation.content) ||
    translations.find((translation) => translation.locale === "en" && translation.title && translation.content) ||
    translations.find((translation) => translation.locale === "zh" && translation.title && translation.content) ||
    translations.find((translation) => translation.title && translation.content) ||
    fallback
  );
}

export async function getPolicyPageForLocale(key: PolicyPageKey, locale: Locale) {
  noStore();

  const page = await prisma.contentPage.findUnique({
    where: { key },
    include: {
      translations: true
    }
  }).catch(() => null);

  if (!page) {
    return fallbackPolicyPage(key, locale);
  }

  if (page.type !== "policy" || page.status !== "published") {
    return null;
  }

  const translations = page.translations.map((translation) => ({
    locale: translation.locale as Locale,
    title: translation.title,
    slug: translation.slug,
    content: translation.content,
    seoTitle: translation.seoTitle,
    focusKeyword: translation.focusKeyword,
    metaDescription: translation.metaDescription,
    ogTitle: translation.ogTitle,
    ogDescription: translation.ogDescription,
    ogImageUrl: translation.ogImageUrl
  }));

  return {
    key,
    status: page.status,
    sortOrder: page.sortOrder,
    updatedAt: page.updatedAt,
    translation: resolveTranslation(translations, locale, fallbackPolicyPage(key, locale).translation),
    hasExactLocaleTranslation: translations.some((translation) =>
      translation.locale === locale &&
      translation.title.trim() &&
      translation.slug.trim() &&
      translation.content.trim()
    )
  };
}

export async function getFooterPolicyLinks(locale: Locale) {
  noStore();

  const pages = await prisma.contentPage.findMany({
    where: {
      type: "policy",
      key: {
        in: policyPageKeys
      }
    },
    include: {
      translations: true
    },
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
  }).catch(() => []);

  if (!pages.length) {
    return policyPageKeys.map((key) => ({
      href: `/${key}`,
      label: policyTitleTranslations[key][locale] || policyTitleTranslations[key].en
    }));
  }

  return pages
    .filter((page) => page.status === "published" && isPolicyPageKey(page.key))
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((page) => {
      const key = page.key as PolicyPageKey;
      const translation = resolveTranslation(
        page.translations.map((item) => ({
          locale: item.locale as Locale,
          title: item.title,
          slug: item.slug,
          content: item.content,
          seoTitle: item.seoTitle,
          focusKeyword: item.focusKeyword,
          metaDescription: item.metaDescription,
          ogTitle: item.ogTitle,
          ogDescription: item.ogDescription,
          ogImageUrl: item.ogImageUrl
        })),
        locale,
        fallbackPolicyPage(key, locale).translation
      );
      return {
        href: `/${key}`,
        label: translation.title || policyTitleTranslations[key][locale] || policyTitleTranslations[key].en
      };
    });
}

export async function getPublishedPolicySitemapPages() {
  const pages = await prisma.contentPage.findMany({
    where: {
      type: "policy",
      key: {
        in: policyPageKeys
      }
    },
    select: {
      key: true,
      status: true,
      updatedAt: true,
      translations: {
        select: {
          locale: true,
          title: true,
          slug: true,
          content: true,
          updatedAt: true
        }
      }
    },
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
  }).catch(() => []);

  if (!pages.length) {
    return policyPageKeys.map((key) => ({
      key,
      updatedAt: fallbackPolicyPage(key, "en").updatedAt,
      locales: [...routing.locales]
    }));
  }

  return pages
    .filter((page) => page.status === "published" && isPolicyPageKey(page.key))
    .map((page) => ({
      key: page.key as PolicyPageKey,
      updatedAt: page.translations.reduce(
        (latest, translation) => (translation.updatedAt > latest ? translation.updatedAt : latest),
        page.updatedAt
      ),
      locales: page.translations
        .filter((translation) =>
          translation.title.trim() &&
          translation.slug.trim() &&
          translation.content.trim()
        )
        .map((translation) => translation.locale)
        .filter((locale): locale is Locale => routing.locales.includes(locale as Locale))
    }));
}
