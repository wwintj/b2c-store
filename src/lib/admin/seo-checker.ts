import { prisma } from "@/lib/prisma";
import {
  buildAlternateLanguages,
  buildLocalizedPath,
  buildMetadataAlternates,
  buildSitemapAlternates,
  getDefaultLocale,
  getSupportedLocales
} from "@/lib/seo/alternate-languages";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildOrganizationJsonLd,
  buildProductJsonLd,
  buildWebsiteJsonLd,
  cleanJsonLd
} from "@/lib/seo/json-ld";
import { absoluteUrl, getSeoSiteDefaults } from "@/lib/seo/metadata";
import { getSeoSettings, normalizeSiteUrl, shouldNoindexPath } from "@/lib/seo/seo-settings";

export type SeoCheckSeverity = "pass" | "warning" | "error" | "info";

export type SeoCheckItem = {
  severity: SeoCheckSeverity;
  module: string;
  title: string;
  message: string;
  suggestion?: string;
  href?: string;
};

export type SeoEntityIssue = {
  id: string;
  title: string;
  slug: string;
  status: "通過" | "警告" | "錯誤";
  issueCount: number;
  suggestions: string[];
  viewHref?: string;
  editHref?: string;
};

type AddCheckInput = Omit<SeoCheckItem, "severity"> & {
  ok?: boolean;
  severity?: SeoCheckSeverity;
};

function addCheck(items: SeoCheckItem[], input: AddCheckInput) {
  items.push({
    severity: input.severity ?? (input.ok ? "pass" : "warning"),
    module: input.module,
    title: input.title,
    message: input.message,
    suggestion: input.suggestion,
    href: input.href
  });
}

function isHttpsUrl(value: string) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function hasDisallowPath(paths: string[], target: string) {
  const normalizedTarget = target.endsWith("/") ? target : `${target}/`;
  return paths.some((path) => {
    const normalizedPath = path.endsWith("/") ? path : `${path}/`;
    return normalizedPath === normalizedTarget || normalizedTarget.startsWith(normalizedPath);
  });
}

function titleLengthStatus(value: string) {
  if (!value.trim()) return "missing";
  if (value.length < 10 || value.length > 70) return "warning";
  return "ok";
}

function descriptionLengthStatus(value: string) {
  if (!value.trim()) return "missing";
  if (value.length < 50 || value.length > 170) return "warning";
  return "ok";
}

function entityStatus(issueCount: number, hasError = false): SeoEntityIssue["status"] {
  if (hasError) return "錯誤";
  return issueCount > 0 ? "警告" : "通過";
}

function sitemapPublicPathCount(basePathCount: number, dynamicCount: number, localeCount: number) {
  return (basePathCount + dynamicCount) * localeCount;
}

export async function runSeoHealthCheck() {
  const [settings, defaults, products, posts] = await Promise.all([
    getSeoSettings(),
    getSeoSiteDefaults(),
    prisma.product.findMany({
      where: { status: "ACTIVE", deletedAt: null },
      include: {
        translations: true,
        images: {
          orderBy: { sortOrder: "asc" },
          take: 1
        },
        category: {
          include: { translations: true }
        }
      },
      orderBy: { updatedAt: "desc" }
    }),
    prisma.blogPost.findMany({
      where: {
        status: "published",
        publishedAt: {
          not: null
        }
      },
      orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }]
    })
  ]);
  const siteUrl = settings.siteUrl;
  const locales = getSupportedLocales();
  const defaultLocale = getDefaultLocale();
  const checks: SeoCheckItem[] = [];
  const fixedPages = [
    { path: "/", title: defaults.homeTitle, description: defaults.description, label: "首頁" },
    { path: "/products", title: "產品", description: "瀏覽產品目錄。", label: "產品列表" },
    { path: "/blog", title: "部落格", description: "閱讀文章與更新內容。", label: "Blog 列表" },
    { path: "/about-us", title: "關於我們", description: "了解品牌與產品理念。", label: "About Us" },
    { path: "/contact-us", title: "聯絡我們", description: "聯絡我們詢問產品或服務。", label: "Contact Us" }
  ];

  addCheck(checks, {
    module: "基礎設置",
    title: "Site URL",
    ok: Boolean(normalizeSiteUrl(siteUrl)),
    severity: normalizeSiteUrl(siteUrl) ? "pass" : "error",
    message: normalizeSiteUrl(siteUrl) ? `Site URL 已設置：${siteUrl}` : "Site URL 格式無效或未設置。",
    suggestion: "請在 SEO 設置中填寫完整站點 URL，例如 https://example.com。"
  });
  addCheck(checks, {
    module: "基礎設置",
    title: "HTTPS",
    ok: isHttpsUrl(siteUrl),
    severity: isHttpsUrl(siteUrl) ? "pass" : "warning",
    message: isHttpsUrl(siteUrl) ? "Site URL 使用 HTTPS。" : "Site URL 未使用 HTTPS。",
    suggestion: "正式站點建議使用 https，避免搜索引擎和瀏覽器降權提示。"
  });
  addCheck(checks, {
    module: "基礎設置",
    title: "默認 SEO Title",
    ok: Boolean(settings.defaultTitle.trim()),
    message: settings.defaultTitle ? "默認 SEO Title 已設置。" : "默認 SEO Title 未設置。",
    suggestion: "補充默認 title，可作為缺省 metadata fallback。"
  });
  addCheck(checks, {
    module: "基礎設置",
    title: "默認 SEO Description",
    ok: Boolean(settings.defaultDescription.trim()),
    message: settings.defaultDescription ? "默認 SEO Description 已設置。" : "默認 SEO Description 未設置。",
    suggestion: "補充默認 description，避免頁面描述空白。"
  });
  addCheck(checks, {
    module: "Open Graph",
    title: "默認 OG Image",
    ok: Boolean(settings.defaultOgImage.trim()),
    message: settings.defaultOgImage ? "默認 Open Graph 圖片已設置。" : "默認 Open Graph 圖片未設置。",
    suggestion: "建議設置默認 Open Graph 圖片，避免頁面分享時無預覽圖。"
  });
  addCheck(checks, {
    module: "基礎設置",
    title: "搜索引擎收錄",
    ok: settings.indexingEnabled,
    severity: settings.indexingEnabled ? "pass" : "warning",
    message: settings.indexingEnabled ? "indexingEnabled 已開啟。" : "indexingEnabled 關閉，robots 將阻止全站收錄。",
    suggestion: "正式上線時通常需要開啟收錄。"
  });

  addCheck(checks, {
    module: "Sitemap",
    title: "Sitemap 啟用",
    ok: settings.sitemap.enabled,
    severity: settings.sitemap.enabled ? "pass" : "warning",
    message: settings.sitemap.enabled ? "sitemap 已啟用。" : "sitemap 未啟用。",
    href: `${siteUrl}/sitemap.xml`
  });
  addCheck(checks, {
    module: "Sitemap",
    title: "Sitemap Site URL",
    ok: Boolean(absoluteUrl("/sitemap.xml", siteUrl)?.startsWith(siteUrl)),
    message: `sitemap 地址：${siteUrl}/sitemap.xml`
  });
  const enabledFixedPageCount = [
    settings.sitemap.includeHome,
    settings.sitemap.includeProducts,
    settings.sitemap.includeBlog,
    settings.sitemap.includeAbout,
    settings.sitemap.includeContact
  ].filter(Boolean).length;
  addCheck(checks, {
    module: "Sitemap",
    title: "固定公開頁",
    ok: enabledFixedPageCount >= 5,
    severity: enabledFixedPageCount >= 5 ? "pass" : "warning",
    message: `固定公開頁 sitemap 開啟數量：${enabledFixedPageCount}/5。`,
    suggestion: "建議包含首頁、產品、Blog、關於我們、聯絡我們。"
  });
  addCheck(checks, {
    module: "Sitemap",
    title: "商品詳情",
    ok: settings.sitemap.includeProductDetails,
    message: `公開商品數量：${products.length}，進入 sitemap 商品數量：${settings.sitemap.includeProductDetails ? products.length : 0}。`
  });
  addCheck(checks, {
    module: "Sitemap",
    title: "Blog 詳情",
    ok: settings.sitemap.includeBlogPosts,
    message: `已發布 Blog 數量：${posts.length}，進入 sitemap Blog 數量：${settings.sitemap.includeBlogPosts ? posts.length : 0}。`
  });
  addCheck(checks, {
    module: "Sitemap",
    title: "多語言 URL",
    ok: locales.length > 1,
    message: `多語言 sitemap URL 預估數量：${sitemapPublicPathCount(enabledFixedPageCount, products.length + posts.length, locales.length)}。`
  });

  const disallowPaths = settings.robots.enabled ? settings.robots.disallowPaths : ["/admin/", "/account/", "/cart", "/checkout/", "/api/", "/login", "/register"];
  addCheck(checks, {
    module: "Robots",
    title: "Robots 啟用",
    ok: settings.robots.enabled,
    message: settings.robots.enabled ? "robots.txt 自動生成已啟用。" : "robots.txt 設置未啟用，會使用默認規則。"
  });
  addCheck(checks, {
    module: "Robots",
    title: "Sitemap 聲明",
    ok: settings.robots.includeSitemap,
    message: settings.robots.includeSitemap ? "robots 會聲明 sitemap 地址。" : "robots 未聲明 sitemap 地址。",
    href: `${siteUrl}/robots.txt`
  });
  ["/admin/", "/account/", "/checkout/", "/api/"].forEach((path) => {
    addCheck(checks, {
      module: "Robots",
      title: `禁止 ${path}`,
      ok: hasDisallowPath(disallowPaths, path),
      severity: hasDisallowPath(disallowPaths, path) ? "pass" : "error",
      message: hasDisallowPath(disallowPaths, path) ? `${path} 已在 robots disallow。` : `${path} 未在 robots disallow。`,
      suggestion: "隱私或後台路徑不應被搜索引擎索引。"
    });
  });
  ["/products", "/blog", "/en/products", "/es/blog"].forEach((path) => {
    addCheck(checks, {
      module: "Robots",
      title: `未誤封 ${path}`,
      ok: !hasDisallowPath(disallowPaths, path),
      severity: !hasDisallowPath(disallowPaths, path) ? "pass" : "error",
      message: !hasDisallowPath(disallowPaths, path) ? `${path} 沒有被 robots 誤封。` : `${path} 可能被 robots 誤封。`
    });
  });

  fixedPages.forEach((page) => {
    const titleStatus = titleLengthStatus(page.title);
    const descriptionStatus = descriptionLengthStatus(page.description);
    const alternates = buildMetadataAlternates(page.path, defaultLocale, siteUrl);
    addCheck(checks, {
      module: "Metadata",
      title: `${page.label} title`,
      ok: titleStatus === "ok",
      severity: titleStatus === "missing" ? "error" : titleStatus === "warning" ? "warning" : "pass",
      message: titleStatus === "ok" ? `${page.label} title 長度合理。` : `${page.label} title 缺失或長度不理想。`
    });
    addCheck(checks, {
      module: "Metadata",
      title: `${page.label} description`,
      ok: descriptionStatus === "ok",
      severity: descriptionStatus === "missing" ? "error" : descriptionStatus === "warning" ? "warning" : "pass",
      message: descriptionStatus === "ok" ? `${page.label} description 長度合理。` : `${page.label} description 缺失或長度不理想。`
    });
    addCheck(checks, {
      module: "Canonical",
      title: `${page.label} canonical`,
      ok: Boolean(alternates.canonical?.startsWith(siteUrl)) && !alternates.canonical.includes("?"),
      message: `${page.label} canonical：${alternates.canonical}`
    });
  });

  const homeLanguages = buildAlternateLanguages("/", siteUrl);
  const productLanguages = buildAlternateLanguages("/products/example", siteUrl);
  const blogLanguages = buildAlternateLanguages("/blog/example", siteUrl);
  addCheck(checks, {
    module: "多語言 SEO",
    title: "語言列表",
    ok: locales.length > 1 && locales.includes(defaultLocale),
    message: `當前語言：${locales.join(", ")}；默認無前綴語言：${defaultLocale}。`
  });
  addCheck(checks, {
    module: "多語言 SEO",
    title: "x-default",
    ok: Boolean(homeLanguages?.["x-default"]),
    message: homeLanguages?.["x-default"] ? `x-default 已配置：${homeLanguages["x-default"]}` : "x-default 未生成。"
  });
  addCheck(checks, {
    module: "多語言 SEO",
    title: "hreflang 生成",
    ok: Boolean(homeLanguages && productLanguages && blogLanguages),
    message: "首頁、產品頁、Blog 頁可生成 hreflang。"
  });

  const organizationJsonLd = buildOrganizationJsonLd({
    siteName: defaults.siteName,
    siteUrl,
    description: defaults.description,
    logoUrl: defaults.defaultOgImage
  });
  const websiteJsonLd = buildWebsiteJsonLd({
    siteName: defaults.siteName,
    siteUrl,
    description: defaults.description
  });
  addCheck(checks, {
    module: "結構化數據",
    title: "Organization JSON-LD",
    ok: Boolean(organizationJsonLd),
    message: organizationJsonLd ? "首頁可生成 Organization JSON-LD。" : "Organization JSON-LD 生成條件不足。"
  });
  addCheck(checks, {
    module: "結構化數據",
    title: "WebSite JSON-LD",
    ok: Boolean(websiteJsonLd),
    message: websiteJsonLd ? "首頁可生成 WebSite JSON-LD。" : "WebSite JSON-LD 生成條件不足。"
  });
  const sampleProduct = products[0];
  const samplePost = posts[0];
  const productJsonLd = sampleProduct
    ? buildProductJsonLd({
        product: {
          slug: sampleProduct.slug,
          title: sampleProduct.translations[0]?.name || sampleProduct.slug,
          shortDescription: sampleProduct.translations[0]?.shortDescription,
          description: sampleProduct.translations[0]?.description,
          imageUrl: sampleProduct.images[0]?.url,
          images: sampleProduct.images.map((image) => ({ url: image.url, alt: image.alt })),
          currency: sampleProduct.currency,
          basePriceCents: sampleProduct.basePriceCents,
          inventoryStatus: sampleProduct.stockQuantity > 0 || sampleProduct.allowBackorder ? "in_stock" : "out_of_stock",
          categoryName: sampleProduct.category?.translations[0]?.name
        },
        reviews: [],
        siteName: defaults.siteName,
        siteUrl
      })
    : undefined;
  addCheck(checks, {
    module: "結構化數據",
    title: "Product JSON-LD",
    ok: Boolean(productJsonLd && (productJsonLd as Record<string, unknown>).offers),
    message: productJsonLd ? "產品詳情可生成 Product JSON-LD 並包含 Offer。" : "目前沒有可檢查的公開商品。"
  });
  const articleJsonLd = samplePost
    ? buildArticleJsonLd({
        post: samplePost,
        siteName: defaults.siteName,
        siteUrl,
        logoUrl: defaults.defaultOgImage
      })
    : undefined;
  addCheck(checks, {
    module: "結構化數據",
    title: "Article JSON-LD",
    ok: Boolean(articleJsonLd),
    message: articleJsonLd ? "Blog 詳情可生成 Article/BlogPosting JSON-LD。" : "目前沒有可檢查的已發布 Blog。"
  });
  addCheck(checks, {
    module: "結構化數據",
    title: "Breadcrumb JSON-LD",
    ok: Boolean(buildBreadcrumbJsonLd({
      items: [
        { name: "Home", path: "/" },
        { name: "Products", path: "/products" }
      ],
      siteUrl
    })),
    message: "產品 / Blog 可生成 Breadcrumb JSON-LD。"
  });
  addCheck(checks, {
    module: "結構化數據",
    title: "清理空字段",
    ok: cleanJsonLd({ a: "", b: undefined, c: null, d: "ok" }) !== undefined,
    message: "JSON-LD helper 會清理 undefined / null / 空字段。"
  });

  const privatePaths = ["/admin", "/account", "/cart", "/checkout", "/checkout/payment", "/api", "/login", "/register", "/order-lookup/result/example"];
  privatePaths.forEach((path) => {
    const inNoindex = shouldNoindexPath(path, settings);
    const inRobots = hasDisallowPath(disallowPaths, path);
    const inSitemap = Boolean(buildSitemapAlternates(path, siteUrl));
    addCheck(checks, {
      module: "隱私頁 noindex",
      title: path,
      ok: (inNoindex || inRobots) && !inSitemap,
      severity: (inNoindex || inRobots) && !inSitemap ? "pass" : "error",
      message: `${path} robots：${inRobots ? "已禁止" : "未禁止"}；noindex：${inNoindex ? "已配置" : "未配置"}；sitemap：${inSitemap ? "可能進入" : "未進入"}。`,
      suggestion: "隱私頁應通過 robots/noindex 控制，且不得進入 sitemap。"
    });
  });

  const productIssues: SeoEntityIssue[] = products.map((product) => {
    const translation = product.translations.find((item) => item.locale === defaultLocale) ?? product.translations[0];
    const suggestions = [
      !translation?.name ? "缺少商品標題" : "",
      !translation?.shortDescription ? "缺少商品短描述" : "",
      !translation?.description ? "缺少商品描述" : "",
      !product.images[0]?.url ? "缺少商品主圖 / OG 圖片" : "",
      !translation?.slug ? "缺少本地化 slug" : "",
      product.basePriceCents <= BigInt(0) ? "商品價格不理想" : "",
      locales.some((locale) => !product.translations.some((item) => item.locale === locale)) ? "部分語言缺少商品翻譯" : ""
    ].filter(Boolean);

    return {
      id: product.id,
      title: translation?.name || product.slug,
      slug: translation?.slug || product.slug,
      status: entityStatus(suggestions.length, !translation?.name || !translation?.slug),
      issueCount: suggestions.length,
      suggestions,
      viewHref: buildLocalizedPath(`/products/${translation?.slug || product.slug}`, defaultLocale),
      editHref: `/admin/products/${product.id}/edit`
    };
  });

  const blogIssues: SeoEntityIssue[] = posts.map((post) => {
    const suggestions = [
      !post.title ? "缺少文章標題" : "",
      !post.excerpt ? "缺少 excerpt / SEO 摘要" : "",
      !post.content ? "缺少文章正文" : "",
      !post.coverImageUrl ? "缺少封面圖 / OG 圖片" : "",
      !post.slug ? "缺少 slug" : "",
      !post.publishedAt ? "缺少發布時間" : "",
      !post.seoTitle ? "建議補充 SEO title" : "",
      !post.seoDescription ? "建議補充 SEO description" : ""
    ].filter(Boolean);

    return {
      id: post.id,
      title: post.title || post.slug,
      slug: post.slug,
      status: entityStatus(suggestions.length, !post.title || !post.slug || !post.content),
      issueCount: suggestions.length,
      suggestions,
      viewHref: buildLocalizedPath(`/blog/${post.slug}`, defaultLocale),
      editHref: `/admin/blog/posts/${post.id}/edit`
    };
  });

  const errorCount = checks.filter((item) => item.severity === "error").length;
  const warningCount = checks.filter((item) => item.severity === "warning").length;
  const passCount = checks.filter((item) => item.severity === "pass").length;
  const score = Math.max(0, Math.min(100, 100 - errorCount * 10 - warningCount * 3));

  return {
    score,
    errorCount,
    warningCount,
    passCount,
    checks,
    issues: checks.filter((item) => item.severity === "error" || item.severity === "warning"),
    productIssues,
    blogIssues,
    stats: {
      siteUrl,
      sitemapUrl: `${siteUrl}/sitemap.xml`,
      robotsUrl: `${siteUrl}/robots.txt`,
      locales,
      defaultLocale,
      publicProducts: products.length,
      sitemapProducts: settings.sitemap.includeProductDetails ? products.length : 0,
      publishedPosts: posts.length,
      sitemapPosts: settings.sitemap.includeBlogPosts ? posts.length : 0,
      multilingualUrlEstimate: sitemapPublicPathCount(enabledFixedPageCount, products.length + posts.length, locales.length)
    }
  };
}
