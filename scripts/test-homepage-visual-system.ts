import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function main() {
  const [
    homepage,
    sectionHeader,
    productCard,
    blogGrid,
    subscription
  ] = await Promise.all([
    readFile("src/app/[locale]/page.tsx", "utf8"),
    readFile("src/components/storefront/homepage/homepage-section-header.tsx", "utf8"),
    readFile("src/components/storefront/product-card.tsx", "utf8"),
    readFile("src/components/storefront/page-content.tsx", "utf8"),
    readFile("src/components/email-subscription-form.tsx", "utf8")
  ]);

  for (const hardcodedColor of [/\b(?:bg|from|via|to|text|border)-slate-/, /\b(?:bg|from|via|to|text|border)-amber-/, /\btext-white\b/, /\bbg-white\b/, /\btext-black\b/]) {
    assert.equal(hardcodedColor.test(homepage), false, `homepage must not use ${hardcodedColor}`);
  }

  assert.ok(homepage.includes("space-y-16 py-8 sm:space-y-20 sm:py-12 lg:py-16"));
  assert.equal(homepage.includes("bg-gradient-to-"), false);
  assert.ok(homepage.includes("border-border/70 bg-card"));
  assert.equal(homepage.includes("bg-foreground"), false);
  assert.equal(homepage.includes("bg-black"), false);
  assert.ok(homepage.includes("text-foreground"));
  assert.ok(homepage.includes("text-muted-foreground"));
  assert.equal(homepage.includes('variant="secondary" size="lg"'), false);
  assert.ok(homepage.includes("border border-border/70 bg-muted/20"));
  assert.ok(homepage.includes('<HomepageSectionHeader eyebrow={homeContent.featuredProductsEyebrow}'));
  assert.ok(homepage.includes('<HomepageSectionHeader eyebrow={homeContent.blogEyebrow}'));
  assert.ok(homepage.includes('<HomepageSectionHeader eyebrow={homeContent.servicesEyebrow}'));
  assert.ok(homepage.includes('variant="homepage"'));
  assert.ok(homepage.includes("BriefcaseBusiness"));
  assert.ok(homepage.includes("motion-safe:hover:-translate-y-0.5"));

  const sectionOrder = [
    "heroEyebrow",
    "sections.featuredProductsEnabled",
    "sections.blogEnabled",
    "sections.servicesEnabled",
    "emailSubscriptionSettings.enabled",
    "sections.contactCtaEnabled"
  ].map((needle) => homepage.indexOf(needle));
  assert.ok(sectionOrder.every((index) => index >= 0));
  assert.deepEqual(sectionOrder, [...sectionOrder].sort((a, b) => a - b));

  assert.ok(sectionHeader.includes("tracking-[0.16em] text-primary"));
  assert.ok(sectionHeader.includes("text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"));
  assert.ok(sectionHeader.includes("text-muted-foreground"));

  assert.ok(productCard.includes('variant?: "default" | "homepage"'));
  assert.ok(productCard.includes("rounded-xl border-border/70 bg-card"));
  assert.ok(productCard.includes("motion-safe:hover:-translate-y-0.5"));
  assert.ok(productCard.includes("motion-safe:group-hover:scale-[1.02]"));
  assert.ok(productCard.includes('"hover:scale-105"'), "default product card behavior must remain available");

  assert.ok(blogGrid.includes('variant?: "default" | "homepage"'));
  assert.ok(blogGrid.includes("rounded-xl border border-border/70 bg-card"));
  assert.ok(blogGrid.includes("motion-safe:hover:-translate-y-0.5"));
  assert.ok(blogGrid.includes("motion-safe:group-hover:scale-[1.02]"));
  assert.ok(blogGrid.includes('"flex h-full flex-col overflow-hidden rounded-lg border bg-card'), "default blog cards must remain unchanged");

  assert.equal(subscription.includes("from-slate-50 to-amber-50"), false);
  assert.equal(subscription.includes("bg-gradient-to-"), false);
  assert.ok(subscription.includes('variant === "blogPost" ? "bg-muted/25"'));
  assert.ok(subscription.includes('"border-border/70 bg-card"'));
  for (const footerVariant of ["footerBanner", "footerCompact", "footerColumn"]) {
    assert.ok(subscription.includes(footerVariant));
  }

  assert.ok(homepage.includes("sections.featuredProductsEnabled && featuredProducts.length"));
  assert.ok(homepage.includes("sections.blogEnabled && homeBlogPosts.length"));
  assert.ok(homepage.includes("sections.servicesEnabled && serviceProducts.length"));
  assert.ok(homepage.includes("emailSubscriptionSettings.enabled && emailSubscriptionSettings.showOnHome"));
  assert.ok(homepage.includes("sections.contactCtaEnabled"));
  assert.ok(homepage.includes('localePathFor("/products", locale)'));
  assert.ok(homepage.includes('localePathFor("/contact-us", locale)'));
  assert.ok(homepage.includes("buildBlogPublicPath(locale)"));
  assert.ok(homepage.includes("buildHomepageMetadata"));
  assert.ok(homepage.includes("<JsonLd"));

  console.log("Homepage visual system tests passed.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
