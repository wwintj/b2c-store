"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { isValidGa4MeasurementId } from "@/lib/settings/google-integrations-utils";

export function GoogleAnalytics({
  enabled,
  measurementId,
  trackAdminVisits
}: {
  enabled: boolean;
  measurementId: string;
  trackAdminVisits: boolean;
}) {
  const pathname = usePathname();
  const cleanMeasurementId = measurementId.trim().toUpperCase();
  const isProduction = process.env.NODE_ENV === "production";
  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");

  if (!isProduction || !enabled || !cleanMeasurementId || !isValidGa4MeasurementId(cleanMeasurementId)) {
    return null;
  }

  if (isAdminPath && !trackAdminVisits) {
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
