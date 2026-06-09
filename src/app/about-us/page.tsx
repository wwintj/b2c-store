import type { Metadata } from "next";
import Link from "next/link";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "About Us | B2C Store",
  description: "Learn about the B2C Store brand, our mission, and how we select products and services for customers."
};

export default function AboutUsPage() {
  return (
    <StorefrontShell>
      <main className="space-y-10 py-12">
        <section className="max-w-3xl space-y-4">
          <p className="text-sm uppercase tracking-wide text-muted-foreground">About Us</p>
          <h1 className="text-4xl font-semibold">Built for practical products and trusted service.</h1>
          <p className="text-muted-foreground">
            B2C Store is a single-merchant storefront for physical products, digital goods,
            and service offerings. We focus on clear product information, reliable operations,
            and a straightforward buying experience.
          </p>
        </section>

        <section className="grid gap-5 md:grid-cols-3">
          <article className="rounded-md border bg-card p-5">
            <h2 className="font-semibold">Our Mission</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Provide useful products and services with transparent details and a stable online experience.
            </p>
          </article>
          <article className="rounded-md border bg-card p-5">
            <h2 className="font-semibold">Who We Serve</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Customers who need dependable products, clear documentation, and responsive support.
            </p>
          </article>
          <article className="rounded-md border bg-card p-5">
            <h2 className="font-semibold">Selection Standard</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              We prioritize practical value, quality, and long-term usefulness over excessive catalog size.
            </p>
          </article>
        </section>

        <section className="rounded-md border bg-muted/30 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold">Explore current products</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Browse the catalog while we continue improving the storefront experience.
              </p>
            </div>
            <Button asChild>
              <Link href="/products">Browse Products</Link>
            </Button>
          </div>
        </section>
      </main>
    </StorefrontShell>
  );
}
