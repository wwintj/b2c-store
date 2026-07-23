import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import {
  defaultHeaderNavigationItems,
  type HeaderNavigationItem
} from "@/lib/settings/site-settings";

export type StorefrontNavigationItem = {
  key: string;
  href: string;
  label: string;
};

type NavigationLabels = {
  home: string;
  products: string;
  blog: string;
  faq: string;
  about: string;
  contact: string;
};

const navigationLabelKeys: Record<string, keyof Omit<NavigationLabels, "home">> = {
  "/products": "products",
  "/blog": "blog",
  "/faq": "faq",
  "/about-us": "about",
  "/contact-us": "contact"
};

export function buildStorefrontNavigation({
  configuredItems,
  locale,
  labels,
  aboutPath = "/about-us"
}: {
  configuredItems: HeaderNavigationItem[];
  locale: Locale;
  labels: NavigationLabels;
  aboutPath?: string;
}): StorefrontNavigationItem[] {
  const enabledItems = configuredItems
    .filter((item) => item.enabled && item.href !== "/")
    .sort((left, right) => left.sortOrder - right.sortOrder);
  const sourceItems = configuredItems.length ? enabledItems : defaultHeaderNavigationItems;

  return [
    {
      key: "home",
      href: localePathFor("/", locale),
      label: labels.home
    },
    ...sourceItems.map((item) => {
      const labelKey = navigationLabelKeys[item.href];

      return {
        key: `${item.href}-${item.sortOrder}`,
        href: localePathFor(item.href === "/about-us" ? aboutPath : item.href, locale),
        label: labelKey
          ? labels[labelKey]
          : locale === "zh"
            ? item.labelZh
            : item.labelEn
      };
    })
  ];
}
