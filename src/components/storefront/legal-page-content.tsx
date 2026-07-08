import Link from "next/link";
import { notFound } from "next/navigation";
import { StorefrontShell } from "@/components/storefront-shell";
import type { Locale } from "@/i18n/routing";
import {
  getLegalPageContent,
  getLegalPageEntry,
  getLegalPageTitle,
  getLegalPagesSettings,
  type LegalPageKey
} from "@/lib/settings/legal-pages-settings";

function safeHref(value: string) {
  if (value.startsWith("/")) return value;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? value : "";
  } catch {
    return "";
  }
}

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).filter(Boolean);

  return parts.map((part, index) => {
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) {
      return <strong key={`${part}-${index}`}>{bold[1]}</strong>;
    }

    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const href = safeHref(link[2].trim());
      if (!href) return link[1];
      const external = href.startsWith("http://") || href.startsWith("https://");
      return (
        <Link key={`${part}-${index}`} href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined} className="font-medium text-primary underline underline-offset-4">
          {link[1]}
        </Link>
      );
    }

    return part;
  });
}

function renderMarkdownBlocks(content: string) {
  const blocks = content
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return blocks.map((block, index) => {
    if (block.startsWith("## ")) {
      return (
        <h2 key={`${index}-${block}`} className="pt-3 text-2xl font-semibold tracking-tight">
          {renderInline(block.replace(/^##\s+/, ""))}
        </h2>
      );
    }

    if (block.startsWith("# ")) {
      return (
        <h2 key={`${index}-${block}`} className="pt-3 text-2xl font-semibold tracking-tight">
          {renderInline(block.replace(/^#\s+/, ""))}
        </h2>
      );
    }

    const lines = block.split(/\n/).map((line) => line.trim()).filter(Boolean);
    if (lines.every((line) => line.startsWith("- "))) {
      return (
        <ul key={`${index}-${block}`} className="list-disc space-y-2 ps-6 leading-7 text-muted-foreground">
          {lines.map((line) => (
            <li key={line}>{renderInline(line.replace(/^-\s+/, ""))}</li>
          ))}
        </ul>
      );
    }

    return (
      <p key={`${index}-${block}`} className="leading-7 text-muted-foreground">
        {renderInline(block)}
      </p>
    );
  });
}

function pageLabel(pageKey: LegalPageKey) {
  return pageKey === "privacyPolicy" ? "Privacy Policy" : "Cookie Policy";
}

function descriptionFor(content: string) {
  return content.replace(/[#*_`>-]/g, "").replace(/\s+/g, " ").trim().slice(0, 180);
}

export async function LegalPageContent({
  pageKey,
  locale
}: {
  pageKey: LegalPageKey;
  locale: Locale;
}) {
  const settings = await getLegalPagesSettings();
  const entry = getLegalPageEntry(settings, pageKey);

  if (!settings.enabled || !entry.enabled) {
    notFound();
  }

  const title = getLegalPageTitle(settings, pageKey, locale);
  const content = getLegalPageContent(settings, pageKey, locale);
  const description = descriptionFor(content);

  return (
    <StorefrontShell locale={locale}>
      <main className="py-12">
        <article className="mx-auto max-w-3xl space-y-8">
          <header className="space-y-3">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-primary">
              {pageLabel(pageKey)}
            </p>
            <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
            {description ? <p className="text-muted-foreground">{description}</p> : null}
            <p className="text-sm text-muted-foreground">
              Last updated: {entry.updatedAt.slice(0, 10)}
            </p>
          </header>

          <div className="space-y-5 rounded-2xl border bg-card p-6 shadow-sm">
            {content.trim() ? renderMarkdownBlocks(content) : (
              <p className="text-muted-foreground">This policy content is being prepared.</p>
            )}
          </div>
        </article>
      </main>
    </StorefrontShell>
  );
}
