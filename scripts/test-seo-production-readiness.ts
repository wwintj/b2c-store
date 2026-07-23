import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import type { Locale } from "../src/i18n/routing";
import {
  buildAlternateLanguages,
  buildMetadataAlternates
} from "../src/lib/seo/alternate-languages";
import {
  getEffectiveNoindexPaths,
  normalizeSeoRuleList,
  normalizeSeoRulePath,
  parseSeoRuleListInput,
  pathMatchesSeoRule,
  shouldNoindexSeoPath,
  stripSeoLocalePrefix
} from "../src/lib/seo/indexing-policy";
import {
  buildArticleJsonLd,
  buildFaqPageJsonLd,
  buildLocalBusinessJsonLd,
  buildProductJsonLd,
  buildWebsiteJsonLd
} from "../src/lib/seo/json-ld";
import { buildRobotsFile } from "../src/lib/seo/robots-policy";
import {
  defaultSeoSettings,
  normalizeSiteUrl,
  type SeoSettings
} from "../src/lib/seo/seo-settings";
import {
  finalizeSitemapEntries,
  safeSitemapLastModified
} from "../src/lib/seo/sitemap-policy";
import {
  createsRedirectCycle,
  type UrlLifecycleRule
} from "../src/lib/seo/url-lifecycle-types";

function settings(overrides: Partial<SeoSettings> = {}): SeoSettings {
  return {
    ...structuredClone(defaultSeoSettings),
    siteUrl: "https://example.com",
    ...overrides
  };
}

function asObject(value: unknown) {
  assert(value && typeof value === "object" && !Array.isArray(value));
  return value as Record<string, unknown>;
}

async function run() {
assert.equal(normalizeSeoRulePath(" https://example.com//account/orders?q=1#x "), "/account/orders");
assert.equal(stripSeoLocalePrefix("/fr/account/orders"), "/account/orders");
assert.equal(pathMatchesSeoRule("/en/account/orders", "/account"), true);
assert.equal(pathMatchesSeoRule("/cartoon", "/cart"), false);
assert.deepEqual(normalizeSeoRuleList([" /admin/ ", "/admin", "", "/api?q=1"]), ["/admin", "/api"]);
assert.deepEqual(parseSeoRuleListInput("/admin?q=1\n/account#orders").paths, ["/admin", "/account"]);
assert.deepEqual(parseSeoRuleListInput("admin\nhttps://example.com/private\n/*").invalidPaths, [
  "admin",
  "https://example.com/private",
  "/*"
]);

const noindexSettings = settings({
  noindex: { paths: ["/account"], extraPaths: ["/preview"] }
});
assert.equal(shouldNoindexSeoPath("/es/account/orders", noindexSettings), true);
assert.equal(shouldNoindexSeoPath("/preview?id=1", noindexSettings), true);
assert.equal(shouldNoindexSeoPath("/products", noindexSettings), false);
assert(getEffectiveNoindexPaths(noindexSettings).includes("/admin"));

const locales: Locale[] = ["zh", "en", "fr"];
const languageSettings = { defaultLocale: "fr" as const, enabledLocales: locales };
const alternateLanguages = buildAlternateLanguages(
  "/products/item",
  "https://example.com",
  {
    zh: "/products/zh-item",
    en: "/products/en-item",
    fr: "/products/fr-item"
  },
  languageSettings
);
assert.equal(alternateLanguages?.["zh-CN"], "https://example.com/products/zh-item");
assert.equal(alternateLanguages?.zh, undefined);
assert.equal(alternateLanguages?.["x-default"], "https://example.com/fr/products/fr-item");

const metadataAlternates = buildMetadataAlternates(
  "/en/products/en-item?q=ignored#ignored",
  "en",
  "https://example.com",
  undefined,
  languageSettings
);
assert.equal(metadataAlternates.canonical, "https://example.com/en/products/en-item");
assert.deepEqual(metadataAlternates.languages, buildAlternateLanguages(
  "/en/products/en-item",
  "https://example.com",
  undefined,
  languageSettings
));

const indexingDisabled = settings({ indexingEnabled: false });
const disabledRobots = buildRobotsFile(indexingDisabled, locales);
assert.deepEqual(disabledRobots.rules, { userAgent: "*", disallow: "/" });
assert.equal(disabledRobots.sitemap, undefined);

const sitemapDisabled = settings({
  sitemap: { ...defaultSeoSettings.sitemap, enabled: false }
});
assert.equal(buildRobotsFile(sitemapDisabled, locales).sitemap, undefined);
const enabledRobots = buildRobotsFile(settings(), locales);
const robotsRules = Array.isArray(enabledRobots.rules) ? enabledRobots.rules[0] : enabledRobots.rules;
const disallow = Array.isArray(robotsRules?.disallow)
  ? robotsRules.disallow
  : [robotsRules?.disallow].filter(Boolean);
assert(disallow.includes("/admin"));
assert(disallow.includes("/en/account"));
assert(disallow.includes("/fr/checkout"));
assert(!disallow.includes("/_next"));
assert.equal(enabledRobots.sitemap, "https://example.com/sitemap.xml");

const stableDate = new Date("2026-01-02T03:04:05.000Z");
assert.equal(
  safeSitemapLastModified(stableDate, new Date("2026-02-01"))?.toISOString(),
  stableDate.toISOString()
);
assert.equal(safeSitemapLastModified(new Date("2099-01-01"), new Date("2026-02-01")), undefined);
assert.equal(safeSitemapLastModified(new Date("invalid")), undefined);
const finalized = finalizeSitemapEntries([
  { url: "https://example.com/products/a" },
  { url: "https://example.com/products/a" },
  { url: "https://example.com/en/account/orders" },
  { url: "https://example.com/preview" },
  { url: "https://example.com/old-product" }
], noindexSettings, new Set(["/old-product"]));
assert.deepEqual(finalized.map((item) => item.url), ["https://example.com/products/a"]);

const productJsonLd = asObject(buildProductJsonLd({
  product: {
    id: "product-1",
    slug: "legacy",
    title: "Visible product",
    currency: "USD",
    basePriceCents: 1999,
    inventoryStatus: "backorder"
  },
  reviews: [{ rating: 5, content: "Visible review", name: "Customer" }],
  locale: "es",
  siteName: "Example",
  siteUrl: "https://example.com",
  includeOffers: false,
  canonicalPath: "/products/producto-visible"
}));
assert.equal(productJsonLd.url, "https://example.com/es/products/producto-visible");
assert.equal(productJsonLd.offers, undefined);
assert(asObject(productJsonLd.aggregateRating).reviewCount === 1);
assert.equal(Array.isArray(productJsonLd.review), true);

const articleJsonLd = asObject(buildArticleJsonLd({
  post: {
    slug: "legacy",
    title: "Article",
    content: "Visible article content.",
    publishedAt: new Date("2026-02-02"),
    updatedAt: new Date("2026-01-01")
  },
  locale: "fr",
  siteName: "Example",
  siteUrl: "https://example.com",
  canonicalPath: "/fr/blog/article-reel"
}));
assert.equal(articleJsonLd.url, "https://example.com/fr/blog/article-reel");
assert.equal(asObject(articleJsonLd.author)["@type"], "Organization");
assert.equal(articleJsonLd.dateModified, articleJsonLd.datePublished);

const websiteJsonLd = asObject(buildWebsiteJsonLd({
  siteName: "Example",
  siteUrl: "https://example.com",
  searchPath: "/en/search"
}));
assert.equal(
  asObject(websiteJsonLd.potentialAction).target,
  "https://example.com/en/search?q={search_term_string}"
);
assert.equal(buildLocalBusinessJsonLd({
  siteName: "Example",
  siteUrl: "https://example.com",
  email: "hello@example.com"
}), undefined);
const faqJsonLd = asObject(buildFaqPageJsonLd([
  { question: "<strong>Question?</strong>", answer: "<p>Visible answer.</p>" },
  { question: "", answer: "Ignored" }
]));
const faqEntities = faqJsonLd.mainEntity as Array<Record<string, unknown>>;
assert.equal(faqEntities.length, 1);
assert.equal(faqEntities[0]?.name, "Question?");

const redirectRules: UrlLifecycleRule[] = [
  {
    id: "a",
    enabled: true,
    sourcePath: "/a",
    action: "permanent_redirect",
    targetPath: "/b",
    statusCode: 301,
    note: "",
    createdAt: "",
    updatedAt: ""
  },
  {
    id: "b",
    enabled: true,
    sourcePath: "/b",
    action: "temporary_redirect",
    targetPath: "/c",
    statusCode: 307,
    note: "",
    createdAt: "",
    updatedAt: ""
  }
];
assert.equal(createsRedirectCycle({
  rules: redirectRules,
  sourcePath: "/c",
  targetPath: "/a"
}), true);
assert.equal(createsRedirectCycle({
  rules: redirectRules,
  sourcePath: "/c",
  targetPath: "/destination"
}), false);
assert.equal(createsRedirectCycle({
  rules: redirectRules,
  sourcePath: "/same",
  targetPath: "/same"
}), true);

assert.equal(normalizeSiteUrl("https://example.com/"), "https://example.com");
assert.equal(normalizeSiteUrl("javascript:alert(1)"), "");

const [
  sitemapSource,
  productSource,
  blogSource,
  searchSource,
  orderLookupSource,
  metadataSource,
  jsonLdSource
] = await Promise.all([
  readFile("src/app/sitemap.ts", "utf8"),
  readFile("src/components/storefront/product-detail-content.tsx", "utf8"),
  readFile("src/components/storefront/page-content.tsx", "utf8"),
  readFile("src/app/[locale]/search/page.tsx", "utf8"),
  readFile("src/app/[locale]/order-lookup/page.tsx", "utf8"),
  readFile("src/lib/seo/metadata.ts", "utf8"),
  readFile("src/lib/seo/json-ld.ts", "utf8")
]);
assert(sitemapSource.includes("if (!settings.indexingEnabled || !settings.sitemap.enabled)"));
assert(sitemapSource.includes("return [];"));
assert(!sitemapSource.includes("lastModified: new Date()"));
assert(sitemapSource.includes("finalizeSitemapEntries"));
assert(productSource.includes("schemaIndexable"));
assert(productSource.includes("resolution.indexable"));
assert(blogSource.includes("postIndexable"));
assert(blogSource.includes("Boolean(publishedPost)"));
assert(searchSource.includes("buildNoIndexMetadata"));
assert(orderLookupSource.includes("buildNoIndexMetadata"));
assert(metadataSource.includes("shouldNoindexSeoPath"));
assert(metadataSource.includes("? { canonical }"));
assert(jsonLdSource.includes("canonicalPath"));
assert(jsonLdSource.includes('{ "@type": "Organization", name: siteName }'));

console.log("SEO production readiness tests passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
