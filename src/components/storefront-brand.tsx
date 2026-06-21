"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";

export function StorefrontBrand({
  logoUrl,
  alt,
  fallbackText,
  mobile = false
}: {
  logoUrl: string;
  alt: string;
  fallbackText: string;
  mobile?: boolean;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => setImageFailed(false), [logoUrl]);

  if (!logoUrl || imageFailed) {
    return <span className="block truncate">{fallbackText}</span>;
  }

  return <img
    src={logoUrl}
    alt={alt}
    onError={() => setImageFailed(true)}
    className={mobile
      ? "h-8 max-h-8 w-auto max-w-full object-contain"
      : "h-10 max-h-10 w-auto max-w-[220px] object-contain"}
  />;
}
