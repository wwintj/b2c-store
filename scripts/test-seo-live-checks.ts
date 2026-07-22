import assert from "node:assert/strict";
import {
  checkCanonical,
  checkHomepage,
  checkHreflang,
  checkRobots,
  isSameOriginUrl,
  skippedHomepageCheck,
  type FetchTextResult
} from "../src/lib/admin/seo-live-check-rules";

const siteUrl = "https://example.com";
const htmlResult = (html: string): FetchTextResult => ({
  ok: true,
  url: `${siteUrl}/`,
  status: 200,
  text: html,
  durationMs: 20
});

assert.equal(checkCanonical(htmlResult('<link rel="canonical" href="https://example.com/">'), siteUrl).status, "passed");
for (const html of [
  "",
  '<link rel="canonical" href="https://other.example/">',
  '<link rel="canonical" href="http://example.com/">',
  '<link rel="canonical" href="https://example.com/?page=1">',
  '<link rel="canonical" href="https://example.com/#top">',
  '<link rel="canonical" href="https://example.com/products">',
  '<link rel="canonical" href="https://example.com/"><link rel="canonical" href="https://example.com/">'
]) {
  assert.equal(checkCanonical(htmlResult(html), siteUrl).status, "failed");
}

const locales = ["zh", "en", "es", "fr", "ru", "ar"] as const;
const alternate = (locale: string, href = `${siteUrl}/${locale}`) => `<link rel="alternate" hreflang="${locale}" href="${href}">`;
const validHreflang = [...locales.map((locale) => alternate(locale)), alternate("x-default", `${siteUrl}/`)].join("");
assert.equal(checkHreflang(htmlResult(validHreflang), siteUrl, [...locales], "zh").status, "passed");
assert.equal(checkHreflang(htmlResult(validHreflang.replace(alternate("fr"), "")), siteUrl, [...locales], "zh").status, "warning");
assert.equal(checkHreflang(htmlResult(validHreflang.replace(alternate("x-default", `${siteUrl}/`), "")), siteUrl, [...locales], "zh").status, "warning");
assert.equal(checkHreflang(htmlResult(validHreflang.replace(alternate("x-default", `${siteUrl}/`), alternate("x-default", `${siteUrl}/en`))), siteUrl, [...locales], "zh").status, "failed");
assert.equal(checkHreflang(htmlResult(`${validHreflang}${alternate("en")}`), siteUrl, [...locales], "zh").status, "failed");
assert.equal(checkHreflang(htmlResult(`${validHreflang}${alternate("de")}`), siteUrl, [...locales], "zh").status, "failed");
assert.equal(checkHreflang(htmlResult(validHreflang.replace(alternate("es"), alternate("es", "https://other.example/es"))), siteUrl, [...locales], "zh").status, "failed");
assert.equal(checkHreflang(htmlResult(validHreflang.replace(alternate("ru"), alternate("ru", `${siteUrl}/ru?q=1`))), siteUrl, [...locales], "zh").status, "failed");

const robotsResult = (text: string): FetchTextResult => ({ ok: true, url: `${siteUrl}/robots.txt`, status: 200, text, durationMs: 10 });
const safeRobots = `
  # Public crawler rules
  USER-AGENT: *
  Disallow: /admin/
  Disallow: /account/
  Disallow: /checkout/
  Disallow: /api/
  Disallow:
  Sitemap: https://example.com/sitemap.xml
`;
assert.equal(checkRobots(robotsResult(safeRobots), siteUrl, true, [...locales]).status, "passed");
assert.equal(checkRobots(robotsResult("User-agent: *\nDisallow: /"), siteUrl, true, [...locales]).status, "failed");
assert.equal(checkRobots(robotsResult("User-agent: *\nDisallow: /"), siteUrl, false, [...locales]).status, "warning");
assert.equal(checkRobots(robotsResult("User-agent: *\nDisallow: /admin/\nSitemap: https://example.com/sitemap.xml"), siteUrl, true, [...locales]).status, "warning");
assert.equal(checkRobots(robotsResult(`${safeRobots}\nDisallow: /fr/products`), siteUrl, true, [...locales]).status, "failed");

const failedHomepage: FetchTextResult = { ok: false, url: `${siteUrl}/`, status: 503, error: "首页不可用。", durationMs: 30 };
assert.equal(checkHomepage(failedHomepage).status, "failed");
assert.equal(skippedHomepageCheck("canonical", "Canonical", "homepage", "/admin/seo/settings").status, "skipped");
assert.equal(isSameOriginUrl("https://example.com/zh", siteUrl), true);
assert.equal(isSameOriginUrl("https://other.example/", siteUrl), false);

console.log("SEO live checks tests passed.");
