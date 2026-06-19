import { notFound } from "next/navigation";
import { StorefrontShell } from "@/components/storefront-shell";
import type { Locale } from "@/i18n/routing";
import {
  getPolicyPageForLocale,
  type PolicyPageKey,
  type ResolvedPolicyPage
} from "@/lib/content/policies";

export type { PolicyPageKey };

function renderMarkdownBlocks(content: string) {
  const blocks = content
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return blocks.map((block, index) => {
    if (block.startsWith("## ")) {
      return (
        <h2 key={`${index}-${block}`} className="pt-3 text-2xl font-semibold tracking-tight">
          {block.replace(/^##\s+/, "")}
        </h2>
      );
    }

    const lines = block.split(/\n/).map((line) => line.trim()).filter(Boolean);
    if (lines.every((line) => line.startsWith("- "))) {
      return (
        <ul key={`${index}-${block}`} className="list-disc space-y-2 ps-6 leading-7 text-muted-foreground">
          {lines.map((line) => (
            <li key={line}>{line.replace(/^-\s+/, "")}</li>
          ))}
        </ul>
      );
    }

    return (
      <p key={`${index}-${block}`} className="leading-7 text-muted-foreground">
        {block}
      </p>
    );
  });
}

function policyDescription(page: ResolvedPolicyPage) {
  return (
    page.translation.metaDescription ||
    page.translation.ogDescription ||
    page.translation.content.replace(/[#*_`>-]/g, "").replace(/\s+/g, " ").trim().slice(0, 180)
  );
}

export async function PolicyPageContent({
  pageKey,
  locale = "zh"
}: {
  pageKey: PolicyPageKey;
  locale?: Locale;
}) {
  const page = await getPolicyPageForLocale(pageKey, locale);

  if (!page) {
    notFound();
  }

  return (
    <StorefrontShell locale={locale}>
      <main className="py-12">
        <article className="mx-auto max-w-3xl space-y-8">
          <header className="space-y-3">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-primary">
              Policy
            </p>
            <h1 className="text-4xl font-semibold tracking-tight">{page.translation.title}</h1>
            {policyDescription(page) ? (
              <p className="text-muted-foreground">{policyDescription(page)}</p>
            ) : null}
            <p className="text-sm text-muted-foreground">
              Last updated: {page.updatedAt.toISOString().slice(0, 10)}
            </p>
          </header>

          <div className="space-y-5 rounded-2xl border bg-card p-6 shadow-sm">
            {renderMarkdownBlocks(page.translation.content)}
          </div>
        </article>
      </main>
    </StorefrontShell>
  );
}
