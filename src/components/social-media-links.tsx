import { Facebook, Instagram, Linkedin, Youtube } from "lucide-react";
import {
  getVisibleSocialMediaLinks,
  type SocialMediaLinksSettings,
  type SocialMediaPlatform
} from "@/lib/settings/social-media-settings";

export { socialMediaPlatforms } from "@/lib/settings/social-media-settings";

export function getSocialMediaLinks(settings: SocialMediaLinksSettings) {
  return getVisibleSocialMediaLinks(settings);
}

export function getSocialMediaUrl(settings: SocialMediaLinksSettings, platform: SocialMediaPlatform) {
  return settings[platform]?.url || "";
}

export function SocialMediaIcon({ platform, className = "h-5 w-5" }: { platform: SocialMediaPlatform; className?: string }) {
  if (platform === "youtube") return <Youtube className={className} aria-hidden="true" />;
  if (platform === "facebook") return <Facebook className={className} aria-hidden="true" />;
  if (platform === "instagram") return <Instagram className={className} aria-hidden="true" />;
  if (platform === "linkedin") return <Linkedin className={className} aria-hidden="true" />;
  if (platform === "reddit") {
    return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="7" /><circle cx="9" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="15" cy="12" r="1" fill="currentColor" stroke="none" /><path d="M9 15.5c1.7 1.1 4.3 1.1 6 0M15.5 6.5l1-4 3.5 1M5.2 10.5a2 2 0 1 0-1.1 3.8M18.8 10.5a2 2 0 1 1 1.1 3.8" /></svg>;
  }
  if (platform === "x") {
    return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24h-6.657l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" /></svg>;
  }
  if (platform === "tiktok") {
    return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 1 1-2-2.75V9.4a6.34 6.34 0 1 0 5.45 6.27V8.73a8.16 8.16 0 0 0 4.77 1.52V6.82c-.34 0-.67-.04-1-.13Z" /></svg>;
  }
  if (platform === "pinterest") {
    return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.64 19.31c-.09-1.58-.02-3.48.4-5.29l1.29-5.46s-.32-.65-.32-1.61c0-1.51.87-2.64 1.96-2.64.93 0 1.37.7 1.37 1.53 0 .93-.59 2.32-.9 3.61-.26 1.08.54 1.96 1.61 1.96 1.93 0 3.41-2.04 3.41-4.98 0-2.6-1.87-4.42-4.54-4.42-3.09 0-4.9 2.32-4.9 4.72 0 .93.36 1.94.81 2.48.09.11.1.2.07.31l-.3 1.23c-.05.2-.16.24-.37.14-1.4-.65-2.27-2.69-2.27-4.33 0-3.53 2.56-6.77 7.39-6.77 3.88 0 6.89 2.77 6.89 6.46 0 3.85-2.43 6.95-5.79 6.95-1.13 0-2.2-.59-2.56-1.28l-.7 2.65c-.25.97-.93 2.18-1.39 2.92.99.31 2.04.48 3.13.48A10 10 0 0 0 12 2Z" /></svg>;
  }
  if (platform === "vk") {
    return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M12.79 17.3h1.08s.33-.04.5-.22c.16-.17.16-.49.16-.49s-.02-1.5.67-1.72c.68-.21 1.56 1.45 2.49 2.09.7.48 1.24.37 1.24.37l2.49-.03s1.3-.08.68-1.1c-.05-.08-.36-.76-1.87-2.16-1.58-1.47-1.37-1.23.54-3.76 1.16-1.54 1.63-2.48 1.48-2.88-.14-.38-1.02-.28-1.02-.28l-2.8.02s-.21-.03-.36.06c-.15.09-.25.3-.25.3s-.45 1.2-1.05 2.22c-1.27 2.15-1.78 2.26-1.99 2.13-.48-.31-.36-1.25-.36-1.91 0-2.08.32-2.94-.61-3.17-.31-.07-.54-.12-1.33-.13-1.02-.01-1.88 0-2.37.24-.32.16-.57.52-.42.54.19.03.63.12.86.43.3.39.29 1.27.29 1.27s.17 2.42-.4 2.72c-.39.21-.93-.22-2.08-2.17-.59-1-1.04-2.11-1.04-2.11s-.09-.21-.24-.32c-.18-.13-.43-.17-.43-.17l-2.66.02s-.4.01-.55.19c-.13.16-.01.48-.01.48s2.08 4.87 4.43 7.32c2.15 2.24 4.59 2.09 4.59 2.09Z" /></svg>;
  }
  if (platform === "tumblr") {
    return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M14.56 21c-3.42 0-5.96-1.76-5.96-5.98V9.63H6V6.72c2.92-1.06 4.14-3.57 4.28-5.72h2.97v5.25h4.38v3.38h-4.38v4.7c0 1.68.85 2.26 2.2 2.26.73 0 1.49-.18 2.08-.4v3.58c-.8.61-1.91 1.23-2.97 1.23Z" /></svg>;
  }
  return null;
}
