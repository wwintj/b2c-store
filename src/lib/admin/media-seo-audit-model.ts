import { getMediaCanonicalKey } from "@/lib/admin/media-library-ui";

export function groupMediaSeoUsageDrafts<T extends { url: string }>(drafts: T[]) {
  const grouped = new Map<string, T[]>();
  for (const draft of drafts) {
    const canonicalKey = getMediaCanonicalKey(draft.url);
    if (!canonicalKey) continue;
    grouped.set(canonicalKey, [...(grouped.get(canonicalKey) ?? []), draft]);
  }
  return Array.from(grouped.entries()).map(([canonicalKey, contexts]) => ({ canonicalKey, contexts }));
}
