import { StorefrontShell } from "@/components/storefront-shell";

export default async function SearchPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = q?.trim() ?? "";

  return (
    <StorefrontShell>
      <section className="space-y-4 py-10">
        <div>
          <h1 className="text-3xl font-semibold">搜尋</h1>
          <p className="mt-2 text-muted-foreground">
            搜尋產品或部落格文章。
          </p>
        </div>
        {query ? (
          <p className="text-sm text-muted-foreground">
            搜尋關鍵字：<span className="font-medium text-foreground">{query}</span>
          </p>
        ) : null}
        <div className="rounded-md border bg-muted/30 p-6 text-sm text-muted-foreground">
          搜尋功能即將開放。
        </div>
      </section>
    </StorefrontShell>
  );
}
