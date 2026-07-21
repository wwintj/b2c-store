import {
  mergeMediaLocalizedSeo,
  mergeMediaLocalizedSeoEntries,
  normalizeMediaLocalizedSeo,
  type MediaLocalizedSeo,
  type MediaLocalizedSeoEntry
} from "@/lib/media-localized-seo";
import type { Locale } from "@/i18n/routing";

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function updateProductMetadataMediaLocalizedSeo({
  metadata,
  mediaId,
  locale,
  entry,
  entries,
  recommendedFileName
}: {
  metadata: unknown;
  mediaId: string;
  locale?: Locale;
  entry?: MediaLocalizedSeoEntry;
  entries?: MediaLocalizedSeo;
  recommendedFileName?: string;
}) {
  const root = object(metadata);
  const media = Array.isArray(root.media) ? root.media.map(object) : [];
  const current = media.find((item) => item.id === mediaId);
  if (!current) return null;
  const currentLocalizedSeo = normalizeMediaLocalizedSeo(current.localizedSeo);
  const localizedSeo = locale && entry
    ? mergeMediaLocalizedSeo(currentLocalizedSeo, locale, entry)
    : mergeMediaLocalizedSeoEntries(currentLocalizedSeo, entries ?? {});
  const nextMedia = media.map((item) => item.id === mediaId ? {
    ...item,
    ...(recommendedFileName !== undefined ? { recommendedFileName } : {}),
    localizedSeo
  } : item);
  return { metadata: { ...root, media: nextMedia }, localizedSeo, mediaItem: current };
}
