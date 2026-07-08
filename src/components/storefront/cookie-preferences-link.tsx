"use client";

import { cookiePreferencesOpenEvent } from "@/components/storefront/cookie-consent-provider";

export function CookiePreferencesLink({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(cookiePreferencesOpenEvent))}
      className="underline underline-offset-4 hover:text-foreground"
    >
      {label}
    </button>
  );
}
