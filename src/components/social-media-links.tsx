import { Facebook, Instagram, Youtube } from "lucide-react";
import type { FooterLink } from "@/lib/settings/site-settings";

export const socialMediaPlatforms = [
  { key: "youtube", label: "YouTube", fieldName: "socialYoutube" },
  { key: "x", label: "X / Twitter", fieldName: "socialX" },
  { key: "facebook", label: "Facebook", fieldName: "socialFacebook" },
  { key: "instagram", label: "Instagram", fieldName: "socialInstagram" },
  { key: "tiktok", label: "TikTok", fieldName: "socialTiktok" }
] as const;

export type SocialMediaPlatform = (typeof socialMediaPlatforms)[number]["key"];

const platformLabels: Record<SocialMediaPlatform, string> = {
  youtube: "YouTube",
  x: "X / Twitter",
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok"
};

function platformFromLink(link: FooterLink): SocialMediaPlatform | null {
  const label = link.label.toLowerCase().replace(/[\s/_-]+/g, "");
  if (label === "youtube") return "youtube";
  if (label === "x" || label === "twitter" || label === "xtwitter") return "x";
  if (label === "facebook") return "facebook";
  if (label === "instagram") return "instagram";
  if (label === "tiktok") return "tiktok";

  try {
    const hostname = new URL(link.href).hostname.toLowerCase().replace(/^www\./, "");
    if (hostname === "youtu.be" || hostname.endsWith("youtube.com")) return "youtube";
    if (hostname === "x.com" || hostname.endsWith("twitter.com")) return "x";
    if (hostname.endsWith("facebook.com") || hostname === "fb.com") return "facebook";
    if (hostname.endsWith("instagram.com")) return "instagram";
    if (hostname.endsWith("tiktok.com")) return "tiktok";
  } catch {
    return null;
  }

  return null;
}

export function getSocialMediaLinks(links: FooterLink[]) {
  const seen = new Set<SocialMediaPlatform>();
  return links.flatMap((link) => {
    const platform = platformFromLink(link);
    if (!platform || seen.has(platform) || !/^https?:\/\//i.test(link.href)) return [];
    seen.add(platform);
    return [{ platform, href: link.href, label: platformLabels[platform] }];
  });
}

export function getSocialMediaUrl(links: FooterLink[], platform: SocialMediaPlatform) {
  return getSocialMediaLinks(links).find((link) => link.platform === platform)?.href || "";
}

export function SocialMediaIcon({ platform, className = "h-5 w-5" }: { platform: SocialMediaPlatform; className?: string }) {
  if (platform === "youtube") return <Youtube className={className} aria-hidden="true" />;
  if (platform === "facebook") return <Facebook className={className} aria-hidden="true" />;
  if (platform === "instagram") return <Instagram className={className} aria-hidden="true" />;
  if (platform === "x") {
    return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24h-6.657l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" /></svg>;
  }
  return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 1 1-2-2.75V9.4a6.34 6.34 0 1 0 5.45 6.27V8.73a8.16 8.16 0 0 0 4.77 1.52V6.82c-.34 0-.67-.04-1-.13Z" /></svg>;
}
