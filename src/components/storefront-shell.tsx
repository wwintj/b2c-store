import Link from "next/link";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { AccountMenu, type AccountMenuItem } from "@/components/account-menu";
import { CartHeaderButton, SiteCartProvider } from "@/components/site-cart";
import { FloatingContactButtons } from "@/components/floating-contact-buttons";
import { EmailSubscriptionForm } from "@/components/email-subscription-form";
import { DesktopHeaderTools } from "@/components/desktop-header-tools";
import { MobileStorefrontHeader } from "@/components/mobile-storefront-header";
import type { RegionPreferenceLabels } from "@/components/region-preference-selector";
import { SiteToastProvider } from "@/components/site-toast";
import { SiteContainer } from "@/components/site-container";
import { StorefrontBrand } from "@/components/storefront-brand";
import { getSocialMediaLinks, SocialMediaIcon } from "@/components/social-media-links";
import { CookiePreferencesLink } from "@/components/storefront/cookie-preferences-link";
import { Button } from "@/components/ui/button";
import { getCartItemCount } from "@/lib/cart";
import { getActiveTopCategories } from "@/lib/catalog";
import { getFooterPolicyLinks } from "@/lib/content/policies";
import { getUnreadContactReplyCount } from "@/lib/contact";
import { sanitizePhoneDigits } from "@/lib/country-calling-codes";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getContactSettings } from "@/lib/settings/contact-settings";
import { getCookieConsentSettings } from "@/lib/settings/cookie-consent-settings";
import { getEmailSubscriptionSettings, getLocalizedSubscriptionCopy } from "@/lib/settings/email-subscription-settings";
import { buildStorefrontNavigation } from "@/lib/storefront-navigation";
import {
  getSiteSettings,
  resolveFooterCopyright,
  type FooterColumn,
  type FooterConfigLink,
  type FooterLink,
  type FooterLocalizedText
} from "@/lib/settings/site-settings";
import { resolveLocalizedLogoAlt } from "@/lib/site-url";
import { getCurrencySettings, getCurrentCurrency } from "@/lib/settings/currency-settings";
import { getAboutPageSettings, getAboutSlug } from "@/lib/settings/about-settings";
import { getSiteLanguageSettings, resolveEnabledLocale } from "@/lib/settings/site-language-settings";

function isExternalHref(href: string) {
  return (
    href.startsWith("http://") ||
    href.startsWith("https://") ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:")
  );
}

function localizedFooterText(text: FooterLocalizedText, locale: Locale) {
  return (
    text[locale] ||
    text.en ||
    text.zh ||
    Object.values(text).find(Boolean) ||
    ""
  );
}

function cookiePreferencesLabel(locale: Locale) {
  const labels: Record<Locale, string> = {
    zh: "Cookie 偏好",
    en: "Cookie preferences",
    es: "Preferencias de cookies",
    fr: "Préférences de cookies",
    ru: "Настройки cookie",
    ar: "تفضيلات ملفات الارتباط"
  };
  return labels[locale];
}

function footerHrefFor(href: string, locale: Locale) {
  if (isExternalHref(href)) {
    return href;
  }

  return localePathFor(href.startsWith("/") ? href : `/${href}`, locale);
}

function accountDisplayName(user: {
  name?: string | null;
  email?: string | null;
}) {
  if (user.name?.trim()) {
    return user.name.trim();
  }

  const emailPrefix = user.email?.split("@")[0]?.trim();
  return emailPrefix || "";
}

function FooterLinks({ title, links }: { title: string; links: FooterLink[] }) {
  if (!title || !links.length) {
    return null;
  }

  return (
    <div className="min-w-0">
      <h3 className="text-sm font-semibold">{title}</h3>
      <nav className="mt-3 space-y-2 text-sm text-muted-foreground">
        {links.map((link) => (
          <a
            key={`${link.label}-${link.href}`}
            href={link.href}
            target={link.openInNewTab || isExternalHref(link.href) ? "_blank" : undefined}
            rel={link.openInNewTab || isExternalHref(link.href) ? "noopener noreferrer" : undefined}
            className="block break-words hover:text-foreground"
          >
            {link.label}
          </a>
        ))}
      </nav>
    </div>
  );
}

function mapFooterConfigLinks(links: FooterConfigLink[], locale: Locale): FooterLink[] {
  return links
    .filter((link) => link.enabled)
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((link) => ({
      label: localizedFooterText(link.label, locale),
      href: footerHrefFor(link.href, locale),
      openInNewTab: link.openInNewTab
    }))
    .filter((link) => Boolean(link.label && link.href));
}

export async function StorefrontShell({
  children,
  locale = "zh",
  alternateLocalePaths
}: {
  children: React.ReactNode;
  locale?: Locale;
  alternateLocalePaths?: Partial<Record<Locale, string>>;
}) {
  const [settings, cartSettings, contactSettings, emailSubscriptionSettings, session, footerCategories, footerPolicyLinks, currencySettings, aboutPageSettings, cookieConsentSettings, languageSettings] = await Promise.all([
    getSiteSettings(),
    getCartSettings(),
    getContactSettings(),
    getEmailSubscriptionSettings(),
    auth(),
    getActiveTopCategories(locale, 12),
    getFooterPolicyLinks(locale),
    getCurrencySettings(),
    getAboutPageSettings(),
    getCookieConsentSettings(),
    getSiteLanguageSettings()
  ]);
  const displayLocale = resolveEnabledLocale(locale, languageSettings);
  const currentCurrency = await getCurrentCurrency(currencySettings);
  const [messages, navT, headerT, cartT, commonT, regionT] = await Promise.all([
    import(`../../messages/${locale}.json`).then((module) => module.default),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "header" }),
    getTranslations({ locale, namespace: "cart" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "regionPreference" })
  ]);
  const regionPreferenceLabels: RegionPreferenceLabels = {
    title: regionT("title"),
    ariaLabel: regionT("ariaLabel")
  };
  const footer = settings.footerSettings;
  const socialMediaLinks = getSocialMediaLinks(footer.socialLinks);
  const headerBranding = settings.headerBranding;
  const logoAlt = resolveLocalizedLogoAlt(
    headerBranding.logoAlt,
    locale,
    settings.frontendSiteName
  );
  const mobileBrandText =
    headerBranding.mobileShortSiteName[locale] ||
    headerBranding.mobileShortSiteName.en ||
    settings.frontendSiteName;
  const mobileBrandLogo = headerBranding.mobileLogoUrl || headerBranding.desktopLogoUrl;
  const footerColumns = footer.footerConfig.columns
    .filter((column) => column.enabled)
    .sort((left, right) => left.sortOrder - right.sortOrder);
  const showFooterSubscription = emailSubscriptionSettings.enabled && emailSubscriptionSettings.showOnFooter;
  const footerSubscriptionCopy = getLocalizedSubscriptionCopy(emailSubscriptionSettings, locale, "footer");
  const navigationItems = buildStorefrontNavigation({
    configuredItems: settings.headerNavigationItems,
    locale,
    aboutPath: `/${getAboutSlug(aboutPageSettings, locale)}`,
    labels: {
      home: commonT("home"),
      products: navT("products"),
      blog: navT("blog"),
      faq: navT("faq"),
      about: navT("about"),
      contact: navT("contact")
    }
  });
  const phoneDigits = contactSettings.phoneNumber
    ? sanitizePhoneDigits(`${contactSettings.phoneCountryCode}${contactSettings.phoneNumber}`)
    : sanitizePhoneDigits(contactSettings.phone);
  const whatsappDigits = contactSettings.whatsappNumber
    ? sanitizePhoneDigits(`${contactSettings.whatsappCountryCode}${contactSettings.whatsappNumber}`)
    : sanitizePhoneDigits(contactSettings.whatsapp);
  const phoneHref = phoneDigits ? `tel:+${phoneDigits}` : "";
  const whatsappHref = whatsappDigits
    ? `https://wa.me/${whatsappDigits}${contactSettings.whatsappMessage ? `?text=${encodeURIComponent(contactSettings.whatsappMessage)}` : ""}`
    : "";
  const shouldShowPhoneButton =
    contactSettings.floating.enabled && contactSettings.floating.phoneEnabled && Boolean(phoneHref);
  const shouldShowWhatsappButton =
    contactSettings.floating.enabled && contactSettings.floating.whatsappEnabled &&
    Boolean(whatsappHref);
  const shouldShowWechatButton =
    contactSettings.floating.enabled && contactSettings.floating.wechatEnabled &&
    Boolean(contactSettings.wechatId || contactSettings.wechatQrUrl);
  const isActiveAdmin =
    session?.user?.role === "super_admin" && session.user.status === "active";
  const displayName = session?.user ? accountDisplayName(session.user) : "";
  const accountMenuItems: AccountMenuItem[] = [];
  const unreadContactReplies = session?.user
    ? await getUnreadContactReplyCount({
        userId: session.user.id
      })
    : 0;

  if (isActiveAdmin) {
    accountMenuItems.push({
      href: "/admin",
      label: headerT("adminDashboard"),
      highlight: true
    });
    accountMenuItems.push({
      href: localePathFor("/account", locale),
      label: headerT("myAccount")
    });
  } else if (cartSettings.enabled && session?.user) {
    accountMenuItems.push({
      href: localePathFor("/account", locale),
      label: headerT("myAccount")
    });
  }

  if (cartSettings.enabled && session?.user) {
    accountMenuItems.push({
      href: localePathFor("/account/messages", locale),
      label: headerT("myMessages"),
      badge: unreadContactReplies
    });
    accountMenuItems.push({
      href: localePathFor("/account/addresses", locale),
      label: headerT("addresses")
    });
    accountMenuItems.push({
      href: localePathFor("/cart", locale),
      label: headerT("myCart")
    });
    accountMenuItems.push({
      href: localePathFor("/account/orders", locale),
      label: headerT("myOrders")
    });
  }
  const mobileAccountMenuItems = accountMenuItems.length
    ? accountMenuItems
    : session?.user
      ? [{ href: localePathFor("/account", locale), label: headerT("myAccount") }]
      : [];
  const cartItemCount = cartSettings.enabled
    ? await getCartItemCount(session?.user?.id)
    : 0;
  const renderFooterColumn = (column: FooterColumn) => {
    const title = localizedFooterText(column.title, locale);

    if (column.type === "companyInfo") {
      return (
        <div key={column.id} className="min-w-0 space-y-3">
          {title ? <h3 className="text-sm font-semibold">{title}</h3> : null}
          <div className="space-y-2">
            <h2 className="text-lg font-semibold">
              {footer.companyName || settings.frontendSiteName}
            </h2>
            {column.options.showDescription !== false && footer.description ? (
              <p className="max-w-xl text-sm text-muted-foreground">
                {footer.description}
              </p>
            ) : null}
          </div>
          {column.options.showContact !== false ? (
            <div className="space-y-1 break-words text-sm text-muted-foreground">
              {(contactSettings.contactEmail || footer.contactEmail) ? <p>{contactSettings.contactEmail || footer.contactEmail}</p> : null}
              {(contactSettings.phoneNumber || contactSettings.phone || footer.phone) ? <p>{contactSettings.phoneNumber ? `${contactSettings.phoneCountryCode} ${contactSettings.phoneNumber}` : contactSettings.phone || footer.phone}</p> : null}
              {(contactSettings.address || footer.address) ? <p>{contactSettings.address || footer.address}</p> : null}
            </div>
          ) : null}
          {column.options.showSocial !== false && socialMediaLinks.length ? (
            <div className="grid w-fit max-w-full grid-cols-5 gap-2" aria-label="Social media">
              {socialMediaLinks.map((link) => (
                <a
                  key={link.key}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={link.label}
                  title={link.label}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors duration-200 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${link.hoverClass}`}
                >
                  <SocialMediaIcon platform={link.key} />
                </a>
              ))}
            </div>
          ) : null}
        </div>
      );
    }

    if (column.type === "productCategories") {
      const maxItems = column.options.maxItems ?? 12;
      const links = footerCategories.slice(0, maxItems).map((category) => ({
        label: category.name,
        href: localePathFor(`/products/category/${encodeURIComponent(category.slug)}`, locale)
      }));

      return <FooterLinks key={column.id} title={title} links={links} />;
    }

    if (column.type === "legalPages") {
      const links = footerPolicyLinks.map((link) => ({
        label: link.label,
        href: localePathFor(link.href, locale)
      }));

      return <FooterLinks key={column.id} title={title} links={links} />;
    }

    return (
      <FooterLinks
        key={column.id}
        title={title}
        links={mapFooterConfigLinks(column.links, locale)}
      />
    );
  };

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <SiteToastProvider>
      <SiteCartProvider
        key={currentCurrency}
        enabled={cartSettings.enabled}
        initialCount={cartItemCount}
        locale={locale}
        paths={{
          cart: localePathFor("/cart", locale),
          checkout: localePathFor("/checkout", locale),
          products: localePathFor("/products", locale)
        }}
        labels={{
          title: cartT("title"),
          emptyTitle: cartT("emptyTitle"),
          emptyDescription: cartT("emptyDescription"),
          viewCart: cartT("viewCart"),
          checkout: cartT("checkout"),
          continueShopping: cartT("continueShopping"),
          quantity: cartT("quantity"),
          unitPrice: cartT("unitPrice"),
          subtotal: cartT("subtotal"),
          total: cartT("total"),
          remove: cartT("remove"),
          clear: cartT("clear"),
          itemRemoved: cartT("itemRemoved"),
          quantityUpdated: cartT("quantityUpdated"),
          cartCleared: cartT("cartCleared"),
          failedUpdate: cartT("failedUpdate"),
          failedRemove: cartT("failedRemove"),
          notEnoughStock: cartT("notEnoughStock"),
          close: commonT("close")
        }}
      >
      <div className="min-h-screen overflow-x-hidden">
        <header className="fixed inset-x-0 top-0 z-50 border-b bg-background/95 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/85">
          <MobileStorefrontHeader
            locale={displayLocale}
            siteName={settings.frontendSiteName}
            brandLogoUrl={mobileBrandLogo}
            brandAlt={logoAlt}
            brandText={mobileBrandText}
            showLanguageShortcut={headerBranding.showMobileLanguageShortcut}
            homeHref={localePathFor("/", locale)}
            navigationItems={navigationItems}
            searchPlaceholder={headerT("searchPlaceholder")}
            searchLabel={commonT("search")}
            menuLabel={headerT("menu")}
            closeLabel={commonT("close")}
            navigationLabel={headerT("navigation")}
            accountSectionLabel={headerT("account")}
            regionPreferenceLabels={regionPreferenceLabels}
            cartEnabled={cartSettings.enabled}
            cartLabel={headerT("cart")}
            cartHref={localePathFor("/cart", locale)}
            accountItems={mobileAccountMenuItems}
            loginHref={!session?.user ? localePathFor("/login", locale) : undefined}
            loginLabel={headerT("login")}
            enabledCurrencies={currencySettings.enabledCurrencies}
            enabledLocales={languageSettings.enabledLocales}
            defaultCurrency={currencySettings.defaultCurrency}
            currentCurrency={currentCurrency}
            alternateLocalePaths={alternateLocalePaths}
          />
          <SiteContainer className="hidden min-h-20 grid-cols-[minmax(0,1fr)_auto] items-center gap-5 py-3 lg:grid">
            <div className="flex min-w-0 items-center gap-x-5">
              <Link href={localePathFor("/", locale)} className="flex min-w-0 max-w-[220px] shrink-0 items-center overflow-hidden text-lg font-semibold">
                <StorefrontBrand logoUrl={headerBranding.desktopLogoUrl} alt={logoAlt} fallbackText={settings.frontendSiteName} />
              </Link>
              <nav className="flex max-w-full items-center gap-x-5 overflow-x-auto whitespace-nowrap text-sm text-muted-foreground [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {navigationItems.map((item) => (
                  <Link key={item.key} href={item.href}>
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>

            <div className="flex min-w-0 shrink-0 items-center justify-end gap-2 justify-self-end">
              <DesktopHeaderTools locale={displayLocale} searchLabel={commonT("search")} searchPlaceholder={headerT("searchPlaceholder")} regionLabels={regionPreferenceLabels} closeLabel={commonT("close")} enabledCurrencies={currencySettings.enabledCurrencies} enabledLocales={languageSettings.enabledLocales} defaultCurrency={currencySettings.defaultCurrency} currentCurrency={currentCurrency} alternateLocalePaths={alternateLocalePaths} />
              {cartSettings.enabled ? (
                <CartHeaderButton label={headerT("cart")} />
              ) : null}
              {accountMenuItems.length ? (
                <AccountMenu
                  ariaLabel={headerT("myAccount")}
                  items={accountMenuItems}
                  logoutLabel={headerT("logout")}
                  displayName={displayName}
                />
              ) : cartSettings.enabled ? (
                <Button asChild size="sm" className="px-4 shadow-sm">
                  <Link href={localePathFor("/login", locale)}>
                    {headerT("login")}
                  </Link>
                </Button>
              ) : null}
            </div>
          </SiteContainer>
        </header>

        <SiteContainer as="main" className="pt-16 lg:pt-20">{children}</SiteContainer>

        <footer className="mt-12 border-t bg-muted/30">
          {showFooterSubscription && emailSubscriptionSettings.footerDisplayMode === "banner" ? (
            <div className="border-b">
              <SiteContainer>
                <EmailSubscriptionForm locale={locale} source="footer" sourcePath={localePathFor("/", locale)} copy={footerSubscriptionCopy} variant="footerBanner" />
              </SiteContainer>
            </div>
          ) : null}
          <SiteContainer
            className={`grid gap-8 py-10 sm:grid-cols-2 ${showFooterSubscription && emailSubscriptionSettings.footerDisplayMode === "column" ? "lg:flex lg:flex-wrap xl:flex-nowrap" : "lg:grid-cols-4"}`}
          >
            {footerColumns.map((column, index) => (
              <div key={column.id} className={`min-w-0 ${showFooterSubscription && emailSubscriptionSettings.footerDisplayMode === "column" ? "lg:min-w-[140px] lg:flex-1" : ""}`}>
                {renderFooterColumn(column)}
                {index === 0 && showFooterSubscription && emailSubscriptionSettings.footerDisplayMode === "compact" ? (
                  <EmailSubscriptionForm locale={locale} source="footer" sourcePath={localePathFor("/", locale)} copy={footerSubscriptionCopy} variant="footerCompact" />
                ) : null}
              </div>
            ))}
            {!footerColumns.length && showFooterSubscription && emailSubscriptionSettings.footerDisplayMode === "compact" ? (
              <EmailSubscriptionForm locale={locale} source="footer" sourcePath={localePathFor("/", locale)} copy={footerSubscriptionCopy} variant="footerCompact" />
            ) : null}
            {showFooterSubscription && emailSubscriptionSettings.footerDisplayMode === "column" ? (
              <div className="min-w-0 sm:col-span-2 lg:min-w-[240px] lg:flex-[1.35]">
                <EmailSubscriptionForm locale={locale} source="footer" sourcePath={localePathFor("/", locale)} copy={footerSubscriptionCopy} variant="footerColumn" />
              </div>
            ) : null}
          </SiteContainer>
          <div className="border-t py-4">
            <SiteContainer className="flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
              <p>
                {resolveFooterCopyright({
                  configuredCopyright: footer.copyright,
                  siteName: settings.frontendSiteName,
                  locale,
                  year: new Date().getFullYear()
                })}
              </p>
              {cookieConsentSettings.enabled ? (
                <nav className="flex flex-wrap gap-x-4 gap-y-2">
                  <CookiePreferencesLink label={cookiePreferencesLabel(locale)} />
                </nav>
              ) : null}
            </SiteContainer>
          </div>
        </footer>

        <FloatingContactButtons
          phoneHref={shouldShowPhoneButton ? phoneHref : ""}
          whatsappHref={shouldShowWhatsappButton ? whatsappHref : ""}
          wechatId={shouldShowWechatButton ? contactSettings.wechatId : ""}
          wechatQrUrl={shouldShowWechatButton ? contactSettings.wechatQrUrl : ""}
          desktopEnabled={contactSettings.floating.desktopEnabled}
          mobileEnabled={contactSettings.floating.mobileEnabled}
          position={contactSettings.floating.position}
        />
      </div>
      </SiteCartProvider>
      </SiteToastProvider>
    </NextIntlClientProvider>
  );
}
