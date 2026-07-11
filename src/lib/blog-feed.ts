import "server-only";

import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getPublishedBlogFeedPosts } from "@/lib/blog";
import { buildBlogPublicPath } from "@/lib/blog-public-path";
import { stripMarkdown } from "@/lib/blog-editor";
import { getBlogSeoForLocale, getBlogSettings } from "@/lib/blog-settings";
import { absoluteUrl, getSeoSiteDefaults } from "@/lib/seo/metadata";

function escapeXml(value: string) {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&apos;"
  })[character] ?? character);
}

function feedDescription(excerpt: string | null, content: string) {
  const value = stripMarkdown(excerpt || content).replace(/\s+/g, " ").trim();
  return value.length > 300 ? `${value.slice(0, 299).trim()}…` : value;
}

export async function buildBlogRssFeed(locale: Locale, routeName: "feed.xml" | "rss.xml" = "feed.xml") {
  const [posts, settings, site] = await Promise.all([
    getPublishedBlogFeedPosts(locale, 20),
    getBlogSettings(),
    getSeoSiteDefaults()
  ]);
  const seo = getBlogSeoForLocale(settings, locale);
  const blogUrl = absoluteUrl(buildBlogPublicPath(locale), site.siteUrl) || site.siteUrl;
  const feedUrl = absoluteUrl(localePathFor(`/${routeName}`, locale), site.siteUrl) || site.siteUrl;
  const lastBuildDate = posts[0]?.publishedAt || new Date();
  const items = posts.map((post) => {
    const link = absoluteUrl(buildBlogPublicPath(locale, post.slug), site.siteUrl) || blogUrl;
    return [
      "    <item>",
      `      <title>${escapeXml(post.title)}</title>`,
      `      <link>${escapeXml(link)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
      `      <description>${escapeXml(feedDescription(post.excerpt, post.content))}</description>`,
      `      <pubDate>${(post.publishedAt || post.createdAt).toUTCString()}</pubDate>`,
      "    </item>"
    ].join("\n");
  }).join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    <title>${escapeXml(seo.title || `${site.siteName} Blog`)}</title>`,
    `    <link>${escapeXml(blogUrl)}</link>`,
    `    <description>${escapeXml(seo.metaDescription || site.description)}</description>`,
    `    <language>${escapeXml(locale)}</language>`,
    `    <lastBuildDate>${lastBuildDate.toUTCString()}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
    items,
    "  </channel>",
    "</rss>"
  ].filter(Boolean).join("\n");
}

export async function createBlogFeedResponse(locale: Locale, routeName: "feed.xml" | "rss.xml" = "feed.xml") {
  return new Response(await buildBlogRssFeed(locale, routeName), {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600"
    }
  });
}
