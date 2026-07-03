"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Check, Copy, Facebook, Linkedin, Send } from "lucide-react";
import type { BlogSettings } from "@/lib/blog-settings-types";

type SharePlatform = keyof BlogSettings["share"]["platforms"];

const platformLabels: Record<SharePlatform, string> = {
  facebook: "Facebook",
  x: "X / Twitter",
  linkedin: "LinkedIn",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  copyLink: "Copy Link"
};

const platformColors: Record<SharePlatform, string> = {
  facebook: "#1877F2",
  x: "#000000",
  linkedin: "#0A66C2",
  whatsapp: "#25D366",
  telegram: "#229ED9",
  copyLink: "#475569"
};

function ShareIcon({ platform }: { platform: SharePlatform }) {
  if (platform === "facebook") return <Facebook className="h-4 w-4" aria-hidden="true" />;
  if (platform === "linkedin") return <Linkedin className="h-4 w-4" aria-hidden="true" />;
  if (platform === "telegram") return <Send className="h-4 w-4" aria-hidden="true" />;
  if (platform === "copyLink") return <Copy className="h-4 w-4" aria-hidden="true" />;
  if (platform === "whatsapp") {
    return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.86 9.86 0 0 0-8.48 14.89L2.4 22l5.25-1.38A9.96 9.96 0 0 0 12.04 22 9.99 9.99 0 0 0 22 12.01 9.99 9.99 0 0 0 12.04 2Zm0 18.25a8.16 8.16 0 0 1-4.16-1.14l-.3-.18-3.11.82.83-3.03-.2-.31a8.08 8.08 0 0 1-1.26-4.4 8.2 8.2 0 1 1 8.2 8.24Zm4.5-6.13c-.25-.13-1.46-.72-1.68-.8-.23-.09-.4-.13-.57.12-.17.25-.65.8-.8.96-.15.17-.3.19-.55.07-.25-.13-1.05-.39-2-1.23-.74-.66-1.24-1.48-1.39-1.73-.14-.25-.01-.38.11-.5.11-.11.25-.3.37-.45.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.13-.57-1.37-.78-1.88-.2-.49-.41-.42-.57-.43h-.49c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.61.13.17 1.78 2.72 4.31 3.81.6.26 1.07.41 1.44.53.6.19 1.15.16 1.58.1.48-.07 1.46-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29Z" /></svg>;
  }
  return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" /></svg>;
}

function buildShareUrl(platform: Exclude<SharePlatform, "copyLink">, url: string, title: string) {
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  if (platform === "facebook") return `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
  if (platform === "x") return `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`;
  if (platform === "linkedin") return `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;
  if (platform === "whatsapp") return `https://api.whatsapp.com/send?text=${encodedTitle}%20${encodedUrl}`;
  return `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`;
}

export function BlogShareButtons({
  title,
  url,
  platforms,
  shareLabel = "Share",
  copiedLabel = "Copied",
  showLabel = true,
  className = ""
}: {
  title: string;
  url: string;
  platforms: BlogSettings["share"]["platforms"];
  shareLabel?: string;
  copiedLabel?: string;
  showLabel?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enabledPlatforms = useMemo(
    () => (Object.keys(platforms) as SharePlatform[]).filter((platform) => platforms[platform]),
    [platforms]
  );

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  if (!enabledPlatforms.length) return null;

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`} aria-label={shareLabel}>
      {showLabel ? <span className="me-1 text-sm font-medium text-muted-foreground">{shareLabel}</span> : null}
      {enabledPlatforms.map((platform) => {
        const color = platformColors[platform];
        const label = platform === "copyLink" && copied ? copiedLabel : platformLabels[platform];
        const style = { "--blog-share-color": color } as CSSProperties;
        const className = "inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors duration-200 hover:border-[var(--blog-share-color)] hover:bg-[var(--blog-share-color)] hover:text-white focus:outline-none focus:ring-2 focus:ring-ring";
        if (platform === "copyLink") {
          return (
            <button
              key={platform}
              type="button"
              aria-label={label}
              title={label}
              onClick={copyLink}
              className={className}
              style={style}
            >
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <ShareIcon platform={platform} />}
            </button>
          );
        }
        return (
          <a
            key={platform}
            href={buildShareUrl(platform, url, title)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${shareLabel}: ${platformLabels[platform]}`}
            title={platformLabels[platform]}
            className={className}
            style={style}
          >
            <ShareIcon platform={platform} />
          </a>
        );
      })}
    </div>
  );
}
