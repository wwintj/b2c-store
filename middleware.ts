import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { isLocale, localeCookieName, routing, type Locale } from "@/i18n/routing";
import {
  defaultPathLocale,
  detectLocaleFromAcceptLanguage,
  detectLocaleFromCountry,
  localePathFor
} from "@/i18n/locale-detection";

const intlMiddleware = createMiddleware({
  locales: routing.locales,
  defaultLocale: routing.defaultLocale,
  localeDetection: false
});

const publicDefaultPathnames = new Set([
  "/login",
  "/register",
  "/search",
  "/products",
  "/about-us",
  "/blog",
  "/contact-us",
  "/faq",
  "/account",
  "/account/orders",
  "/account/addresses",
  "/cart",
  "/checkout",
  "/checkout/cancel",
  "/checkout/payment",
  "/checkout/success",
  "/order-lookup"
]);

function countryFromHeaders(request: NextRequest) {
  return (
    request.headers.get("cf-ipcountry") ||
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("x-country-code") ||
    request.headers.get("x-geo-country")
  );
}

function detectLocale(request: NextRequest): Locale {
  const cookieLocale = request.cookies.get(localeCookieName)?.value;
  if (isLocale(cookieLocale)) {
    return cookieLocale;
  }

  const countryLocale = detectLocaleFromCountry(countryFromHeaders(request));
  if (countryLocale) {
    return countryLocale;
  }

  const browserLocale = detectLocaleFromAcceptLanguage(
    request.headers.get("accept-language")
  );

  return browserLocale ?? routing.defaultLocale;
}

function shouldSkipLocaleMiddleware(pathname: string) {
  return (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/uploads") ||
    pathname === "/favicon.ico" ||
    /\.[a-z0-9]+$/i.test(pathname)
  );
}

export default function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const [, firstSegment] = pathname.split("/");

  if (shouldSkipLocaleMiddleware(pathname)) {
    return NextResponse.next();
  }

  if (isLocale(firstSegment)) {
    return intlMiddleware(request);
  }

  if (pathname === "/" || pathname === "") {
    const locale = detectLocale(request);
    if (locale === defaultPathLocale) {
      return NextResponse.next();
    }

    const url = request.nextUrl.clone();
    url.pathname = localePathFor(pathname, locale);
    return NextResponse.redirect(url);
  }

  if (publicDefaultPathnames.has(pathname) || pathname.startsWith("/products/") || pathname.startsWith("/blog/")) {
    return NextResponse.next();
  }

  // A configured default-locale About slug is resolved by the localized dynamic route.
  // Unknown single-segment paths still end in notFound(), but never become message filenames.
  if (pathname.split("/").filter(Boolean).length === 1) {
    const url = request.nextUrl.clone();
    url.pathname = `/${defaultPathLocale}${pathname}`;
    const headers = new Headers(request.headers);
    headers.set("X-NEXT-INTL-LOCALE", defaultPathLocale);
    return NextResponse.rewrite(url, { request: { headers } });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|admin|_next|uploads|.*\\..*).*)"]
};
