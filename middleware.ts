import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { isLocale, localeCookieName, routing, type Locale } from "@/i18n/routing";

const intlMiddleware = createMiddleware({
  locales: routing.locales,
  defaultLocale: routing.defaultLocale,
  localeDetection: false
});

function detectLocale(request: NextRequest): Locale {
  const cookieLocale = request.cookies.get(localeCookieName)?.value;
  if (isLocale(cookieLocale)) {
    return cookieLocale;
  }

  // TODO: After auth is implemented, check the logged-in user's profile locale
  // before falling back to network and browser signals.
  const country = request.headers.get("CF-IPCountry")?.toUpperCase();
  if (country === "CN") {
    return "zh";
  }

  const acceptLanguage = request.headers.get("accept-language") ?? "";
  const browserLocale = acceptLanguage
    .split(",")
    .map((item) => item.trim().split("-")[0])
    .find(isLocale);

  return browserLocale ?? routing.defaultLocale;
}

export default function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const [, firstSegment] = pathname.split("/");

  if (
    pathname === "" ||
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/search" ||
    pathname === "/products" ||
    pathname.startsWith("/products/")
  ) {
    return NextResponse.next();
  }

  if (pathname !== "/" && !isLocale(firstSegment)) {
    const locale = detectLocale(request);
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname}`;
    return NextResponse.redirect(url);
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: ["/((?!api|admin|_next|.*\\..*).*)"]
};
