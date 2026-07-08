"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import {
  cookieConsentChangeEvent,
  cookieConsentStorageKey,
  type StoredCookieConsent
} from "@/components/storefront/cookie-consent-provider";
import { isValidGa4MeasurementId } from "@/lib/settings/google-integrations-utils";

export function GoogleAnalytics({
  enabled,
  measurementId,
  trackAdminVisits,
  cookieConsentEnabled,
  cookieConsentVersion
}: {
  enabled: boolean;
  measurementId: string;
  trackAdminVisits: boolean;
  cookieConsentEnabled: boolean;
  cookieConsentVersion: number;
}) {
  const pathname = usePathname();
  const [analyticsAllowed, setAnalyticsAllowed] = useState(!cookieConsentEnabled);
  const cleanMeasurementId = measurementId.trim().toUpperCase();
  const isProduction = process.env.NODE_ENV === "production";
  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");

  useEffect(() => {
    if (!cookieConsentEnabled) {
      setAnalyticsAllowed(true);
      return;
    }

    function readConsent() {
      try {
        const raw = window.localStorage.getItem(cookieConsentStorageKey);
        if (!raw) {
          setAnalyticsAllowed(false);
          return;
        }

        const parsed = JSON.parse(raw) as Partial<StoredCookieConsent>;
        setAnalyticsAllowed(parsed.version === cookieConsentVersion && parsed.analytics === true);
      } catch {
        setAnalyticsAllowed(false);
      }
    }

    readConsent();
    window.addEventListener(cookieConsentChangeEvent, readConsent);
    window.addEventListener("storage", readConsent);
    return () => {
      window.removeEventListener(cookieConsentChangeEvent, readConsent);
      window.removeEventListener("storage", readConsent);
    };
  }, [cookieConsentEnabled, cookieConsentVersion]);

  if (!isProduction || !enabled || !cleanMeasurementId || !isValidGa4MeasurementId(cleanMeasurementId)) {
    return null;
  }

  if (isAdminPath && !trackAdminVisits) {
    return null;
  }

  if (!isAdminPath && cookieConsentEnabled && !analyticsAllowed) {
    return null;
  }

  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${cleanMeasurementId}`} strategy="afterInteractive" />
      <Script id="google-analytics-gtag" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${cleanMeasurementId}');
        `}
      </Script>
    </>
  );
}
