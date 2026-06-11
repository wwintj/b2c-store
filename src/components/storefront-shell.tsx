import Link from "next/link";
import { ShoppingCart, User } from "lucide-react";
import { CountryCurrencySelector } from "@/components/country-currency-selector";
import { FloatingContactButtons } from "@/components/floating-contact-buttons";
import { HeaderSearchForm } from "@/components/header-search-form";
import { Button } from "@/components/ui/button";
import { sanitizePhoneDigits } from "@/lib/country-calling-codes";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getContactSettings } from "@/lib/settings/contact-settings";
import { getSiteSettings, type FooterLink } from "@/lib/settings/site-settings";

const storefrontNavigationHrefs = new Set([
  "/products",
  "/about-us",
  "/blog",
  "/contact-us"
]);

const storefrontContainerClassName =
  "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";

const navigationLabels: Record<string, string> = {
  "/products": "產品",
  "/about-us": "關於我們",
  "/blog": "部落格",
  "/contact-us": "聯絡我們"
};

function isExternalHref(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

function FooterLinks({ title, links }: { title: string; links: FooterLink[] }) {
  return (
    <div className="min-w-0">
      <h3 className="text-sm font-semibold">{title}</h3>
      <nav className="mt-3 space-y-2 text-sm text-muted-foreground">
        {links.map((link) => (
          <a
            key={`${link.label}-${link.href}`}
            href={link.href}
            target={isExternalHref(link.href) ? "_blank" : undefined}
            rel={isExternalHref(link.href) ? "noopener noreferrer" : undefined}
            className="block break-words hover:text-foreground"
          >
            {link.label}
          </a>
        ))}
      </nav>
    </div>
  );
}

export async function StorefrontShell({
  children
}: {
  children: React.ReactNode;
}) {
  const [settings, cartSettings, contactSettings] = await Promise.all([
    getSiteSettings(),
    getCartSettings(),
    getContactSettings()
  ]);
  const footer = settings.footerSettings;
  const navigationItems = settings.headerNavigationItems
    .filter((item) => item.enabled && storefrontNavigationHrefs.has(item.href))
    .sort((left, right) => left.sortOrder - right.sortOrder);
  const phoneSource = `${contactSettings.phoneCountryCode}${contactSettings.phoneNumber || contactSettings.phone}`;
  const phoneDigits = sanitizePhoneDigits(
    phoneSource
  );
  const whatsappSource = `${contactSettings.whatsappCountryCode}${contactSettings.whatsappNumber || contactSettings.whatsapp}`;
  const whatsappDigits = sanitizePhoneDigits(
    whatsappSource
  );
  const phoneHref = phoneDigits ? `tel:+${phoneDigits}` : "";
  const whatsappHref = whatsappDigits
    ? `https://wa.me/${whatsappDigits}${contactSettings.whatsappMessage ? `?text=${encodeURIComponent(contactSettings.whatsappMessage)}` : ""}`
    : "";
  const shouldShowPhoneButton =
    contactSettings.showFloatingPhone && Boolean(phoneHref);
  const shouldShowWhatsappButton =
    contactSettings.showFloatingWhatsapp &&
    Boolean(whatsappHref);
  const shouldShowWechatButton =
    contactSettings.showFloatingWechat &&
    Boolean(contactSettings.wechatId || contactSettings.wechatQrUrl);

  return (
    <div className="min-h-screen overflow-x-hidden">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div
          className={`${storefrontContainerClassName} grid min-h-20 grid-cols-[minmax(0,1fr)_auto] gap-3 py-3 lg:grid-cols-[minmax(360px,1fr)_420px_minmax(220px,auto)] lg:items-center`}
        >
          <div className="col-start-1 row-start-1 flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2 lg:col-auto lg:row-auto">
            <Link href="/" className="min-w-0 truncate text-lg font-semibold sm:max-w-none">
              {settings.frontendSiteName}
            </Link>
            <nav className="flex max-w-full items-center gap-x-5 overflow-x-auto whitespace-nowrap text-sm text-muted-foreground [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {navigationItems.map((item) => (
                <Link key={`${item.href}-${item.sortOrder}`} href={item.href}>
                  {navigationLabels[item.href] ?? item.labelZh}
                </Link>
              ))}
            </nav>
          </div>

          <div className="col-span-2 min-w-0 lg:col-span-1 lg:w-[420px] lg:min-w-[420px] lg:max-w-[420px]">
            <HeaderSearchForm
              placeholder="搜尋產品或文章"
              className="w-full lg:w-[420px] lg:min-w-[420px] lg:max-w-[420px]"
            />
          </div>

          <div className={`col-start-2 row-start-1 flex shrink-0 items-center justify-end gap-2 justify-self-end lg:col-auto lg:row-auto ${cartSettings.enabled ? "w-[216px] min-w-[216px] lg:w-[220px] lg:min-w-[220px]" : "w-auto min-w-0"}`}>
            <CountryCurrencySelector />
            {cartSettings.enabled ? (
              <>
                <Button asChild variant="ghost" size="icon">
                  <Link href="/login" aria-label="登入">
                    <User className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="ghost" size="icon">
                  <Link href="/cart" aria-label="購物車">
                    <ShoppingCart className="h-4 w-4" />
                  </Link>
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </header>

      <main className={storefrontContainerClassName}>{children}</main>

      <footer className="mt-12 border-t bg-muted/30">
        <div
          className={`${storefrontContainerClassName} grid gap-8 py-10 md:grid-cols-[minmax(0,1.4fr)_1fr_1fr]`}
        >
          <div className="min-w-0 space-y-3">
            <h2 className="text-lg font-semibold">{footer.companyName}</h2>
            {footer.description ? (
              <p className="max-w-xl text-sm text-muted-foreground">
                {footer.description}
              </p>
            ) : null}
            <div className="space-y-1 break-words text-sm text-muted-foreground">
              {footer.contactEmail ? <p>{footer.contactEmail}</p> : null}
              {footer.phone ? <p>{footer.phone}</p> : null}
              {footer.address ? <p>{footer.address}</p> : null}
            </div>
            {footer.socialLinks.length ? (
              <div className="flex flex-wrap gap-3 text-sm">
                {footer.socialLinks.map((link) => (
                  <a
                    key={`${link.label}-${link.href}`}
                    href={link.href}
                    target={isExternalHref(link.href) ? "_blank" : undefined}
                    rel={isExternalHref(link.href) ? "noopener noreferrer" : undefined}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    {link.label}
                  </a>
                ))}
              </div>
            ) : null}
          </div>
          <FooterLinks title={footer.column1Title} links={footer.column1Links} />
          <FooterLinks title={footer.column2Title} links={footer.column2Links} />
        </div>
        <div className="border-t py-4">
          <p className={`${storefrontContainerClassName} text-xs text-muted-foreground`}>
            {footer.copyright}
          </p>
        </div>
      </footer>

      <FloatingContactButtons
        phoneHref={shouldShowPhoneButton ? phoneHref : ""}
        whatsappHref={shouldShowWhatsappButton ? whatsappHref : ""}
        wechatId={shouldShowWechatButton ? contactSettings.wechatId : ""}
        wechatQrUrl={shouldShowWechatButton ? contactSettings.wechatQrUrl : ""}
      />
    </div>
  );
}
