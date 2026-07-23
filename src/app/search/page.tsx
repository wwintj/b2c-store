import { StorefrontShell } from "@/components/storefront-shell";
import { SearchContent } from "@/components/storefront/search-content";
import { buildNoIndexMetadata } from "@/lib/seo/metadata";

export const metadata = buildNoIndexMetadata("搜索");

export default async function SearchPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const params = await searchParams;

  return (
    <StorefrontShell locale="zh">
      <SearchContent locale="zh" searchParams={params} />
    </StorefrontShell>
  );
}
