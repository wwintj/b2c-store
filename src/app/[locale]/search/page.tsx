import { StorefrontShell } from "@/components/storefront-shell";
import { SearchContent } from "@/components/storefront/search-content";
import type { Locale } from "@/i18n/routing";
import { buildNoIndexMetadata } from "@/lib/seo/metadata";

export const metadata = buildNoIndexMetadata("Search");

export default async function LocalizedSearchPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);

  return (
    <StorefrontShell locale={locale as Locale}>
      <SearchContent locale={locale as Locale} searchParams={query} />
    </StorefrontShell>
  );
}
