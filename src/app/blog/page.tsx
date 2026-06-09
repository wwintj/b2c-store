import type { Metadata } from "next";
import { StorefrontShell } from "@/components/storefront-shell";

export const metadata: Metadata = {
  title: "Blog | B2C Store",
  description: "Updates, guides, and product notes from B2C Store. The formal article system is coming soon."
};

const placeholderPosts = [
  {
    title: "Product selection notes",
    summary: "How we think about practical value, product fit, and long-term usefulness."
  },
  {
    title: "Digital delivery planning",
    summary: "A preview of future protected digital delivery and customer access workflows."
  },
  {
    title: "Service product basics",
    summary: "How service products can be presented clearly in a single-merchant storefront."
  }
];

export default function BlogPage() {
  return (
    <StorefrontShell>
      <main className="space-y-8 py-12">
        <section className="max-w-3xl space-y-3">
          <p className="text-sm uppercase tracking-wide text-muted-foreground">Blog</p>
          <h1 className="text-4xl font-semibold">Ideas, guides, and storefront updates.</h1>
          <p className="text-muted-foreground">
            The formal article system is not implemented yet. This page is a placeholder for
            future guides, product notes, and company updates.
          </p>
        </section>

        <section className="grid gap-5 md:grid-cols-3">
          {placeholderPosts.map((post) => (
            <article key={post.title} className="rounded-md border bg-card p-5">
              <h2 className="font-semibold">{post.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{post.summary}</p>
            </article>
          ))}
        </section>

        <p className="rounded-md border bg-muted/30 p-4 text-sm text-muted-foreground">
          More articles are coming soon.
        </p>
      </main>
    </StorefrontShell>
  );
}
