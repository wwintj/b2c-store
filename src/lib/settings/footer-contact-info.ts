import type { ContactSettings } from "@/lib/settings/contact-settings";
import type { FooterSettings } from "@/lib/settings/site-settings";
import { neutralFallbackSiteName } from "@/lib/site-url";

export type FooterContactSummary = {
  companyName: string;
  contactEmail: string;
  phone: string;
  address: string;
};

type FooterContactSource = Pick<
  ContactSettings,
  "companyName" | "contactEmail" | "phoneCountryCode" | "phoneNumber" | "phone" | "address"
>;

type LegacyFooterContactSource = Pick<
  FooterSettings,
  "companyName" | "contactEmail" | "phone" | "address"
>;

function text(value: string | null | undefined) {
  return value?.trim() || "";
}

export function buildFooterContactSummary(
  contactSettings: FooterContactSource
): FooterContactSummary {
  const phoneNumber = text(contactSettings.phoneNumber);
  const phoneCountryCode = text(contactSettings.phoneCountryCode);

  return {
    companyName: text(contactSettings.companyName),
    contactEmail: text(contactSettings.contactEmail),
    phone: phoneNumber
      ? [phoneCountryCode, phoneNumber].filter(Boolean).join(" ")
      : text(contactSettings.phone),
    address: text(contactSettings.address)
  };
}

export function resolveFooterContactInfo({
  contactSettings,
  frontendSiteName,
  footerSettings,
  fallbackSiteName = neutralFallbackSiteName
}: {
  contactSettings: FooterContactSource;
  frontendSiteName?: string | null;
  footerSettings: LegacyFooterContactSource;
  fallbackSiteName?: string | null;
}): FooterContactSummary {
  const unified = buildFooterContactSummary(contactSettings);

  return {
    companyName:
      unified.companyName ||
      text(frontendSiteName) ||
      text(footerSettings.companyName) ||
      text(fallbackSiteName) ||
      neutralFallbackSiteName,
    contactEmail: unified.contactEmail || text(footerSettings.contactEmail),
    phone: unified.phone || text(footerSettings.phone),
    address: unified.address || text(footerSettings.address)
  };
}
