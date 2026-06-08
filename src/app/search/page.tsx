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
          <h1 className="text-3xl font-semibold">Search</h1>
          <p className="mt-2 text-muted-foreground">
            Search products or blog posts.
          </p>
        </div>
        {query ? (
          <p className="text-sm text-muted-foreground">
            Search keyword: <span className="font-medium text-foreground">{query}</span>
          </p>
        ) : null}
        <div className="rounded-md border bg-muted/30 p-6 text-sm text-muted-foreground">
          Search is coming soon.
        </div>
      </section>
    </StorefrontShell>
  );
}
