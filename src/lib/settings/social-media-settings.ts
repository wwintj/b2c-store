export const socialMediaPlatforms = [
  { key: "youtube", label: "YouTube", fieldName: "socialYoutube", hoverClass: "hover:border-[#FF0000] hover:bg-[#FF0000] hover:text-white" },
  { key: "x", label: "X / Twitter", fieldName: "socialX", hoverClass: "hover:border-black hover:bg-black hover:text-white" },
  { key: "facebook", label: "Facebook", fieldName: "socialFacebook", hoverClass: "hover:border-[#1877F2] hover:bg-[#1877F2] hover:text-white" },
  { key: "instagram", label: "Instagram", fieldName: "socialInstagram", hoverClass: "hover:border-[#E4405F] hover:bg-[#E4405F] hover:text-white" },
  { key: "tiktok", label: "TikTok", fieldName: "socialTiktok", hoverClass: "hover:border-black hover:bg-black hover:text-white" },
  { key: "pinterest", label: "Pinterest", fieldName: "socialPinterest", hoverClass: "hover:border-[#E60023] hover:bg-[#E60023] hover:text-white" },
  { key: "linkedin", label: "LinkedIn", fieldName: "socialLinkedin", hoverClass: "hover:border-[#0A66C2] hover:bg-[#0A66C2] hover:text-white" },
  { key: "reddit", label: "Reddit", fieldName: "socialReddit", hoverClass: "hover:border-[#FF4500] hover:bg-[#FF4500] hover:text-white" },
  { key: "vk", label: "VK / VKontakte", fieldName: "socialVk", hoverClass: "hover:border-[#0077FF] hover:bg-[#0077FF] hover:text-white" },
  { key: "tumblr", label: "Tumblr", fieldName: "socialTumblr", hoverClass: "hover:border-[#36465D] hover:bg-[#36465D] hover:text-white" }
] as const;

export type SocialMediaPlatform = (typeof socialMediaPlatforms)[number]["key"];
export type SocialMediaLinkSetting = { enabled: boolean; url: string };
export type SocialMediaLinksSettings = Record<SocialMediaPlatform, SocialMediaLinkSetting>;

export function createDefaultSocialMediaLinks(): SocialMediaLinksSettings {
  return Object.fromEntries(
    socialMediaPlatforms.map(({ key }) => [key, { enabled: false, url: "" }])
  ) as SocialMediaLinksSettings;
}

function platformFromLegacyLink(labelValue: unknown, urlValue: unknown): SocialMediaPlatform | null {
  const label = String(labelValue ?? "").toLowerCase().replace(/[\s/_-]+/g, "");
  const labelAliases: Partial<Record<string, SocialMediaPlatform>> = {
    youtube: "youtube", x: "x", twitter: "x", xtwitter: "x", facebook: "facebook",
    instagram: "instagram", tiktok: "tiktok", pinterest: "pinterest", linkedin: "linkedin",
    reddit: "reddit", vk: "vk", vkontakte: "vk", vkvkontakte: "vk", tumblr: "tumblr"
  };
  if (labelAliases[label]) return labelAliases[label] || null;

  try {
    const hostname = new URL(String(urlValue ?? "")).hostname.toLowerCase().replace(/^www\./, "");
    if (hostname === "youtu.be" || hostname.endsWith("youtube.com")) return "youtube";
    if (hostname === "x.com" || hostname.endsWith("twitter.com")) return "x";
    if (hostname.endsWith("facebook.com") || hostname === "fb.com") return "facebook";
    if (hostname.endsWith("instagram.com")) return "instagram";
    if (hostname.endsWith("tiktok.com")) return "tiktok";
    if (hostname.endsWith("pinterest.com") || hostname === "pin.it") return "pinterest";
    if (hostname.endsWith("linkedin.com")) return "linkedin";
    if (hostname.endsWith("reddit.com")) return "reddit";
    if (hostname === "vk.com" || hostname.endsWith("vkontakte.ru")) return "vk";
    if (hostname.endsWith("tumblr.com")) return "tumblr";
  } catch {
    return null;
  }
  return null;
}

function readSetting(value: unknown): SocialMediaLinkSetting {
  if (typeof value === "string") {
    const url = value.trim();
    return { enabled: Boolean(url), url };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { enabled: false, url: "" };
  }
  const record = value as Record<string, unknown>;
  const url = String(record.url ?? "").trim();
  return { enabled: typeof record.enabled === "boolean" ? record.enabled : Boolean(url), url };
}

export function normalizeSocialMediaLinks(value: unknown): SocialMediaLinksSettings {
  const result = createDefaultSocialMediaLinks();
  if (Array.isArray(value)) {
    value.forEach((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return;
      const record = item as Record<string, unknown>;
      const platform = platformFromLegacyLink(record.label, record.href ?? record.url);
      if (!platform) return;
      const url = String(record.href ?? record.url ?? "").trim();
      result[platform] = { enabled: record.enabled !== false && Boolean(url), url };
    });
    return result;
  }
  if (!value || typeof value !== "object") return result;
  const record = value as Record<string, unknown>;
  socialMediaPlatforms.forEach(({ key }) => {
    const legacyKey = key === "x" ? record.twitter : key === "vk" ? record.vkontakte : undefined;
    result[key] = readSetting(record[key] ?? legacyKey);
  });
  return result;
}

export function isSafeSocialMediaUrl(value: string) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function getVisibleSocialMediaLinks(settings: SocialMediaLinksSettings) {
  return socialMediaPlatforms.flatMap((platform) => {
    const setting = settings[platform.key];
    if (!setting.enabled || !isSafeSocialMediaUrl(setting.url)) return [];
    return [{ ...platform, href: setting.url }];
  });
}
