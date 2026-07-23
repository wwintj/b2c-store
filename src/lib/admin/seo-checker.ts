import { prisma } from "@/lib/prisma";
import {
  buildAlternateLanguages,
  buildLocalizedPath,
  buildMetadataAlternates,
  buildSitemapAlternates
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
import {
  getSeoSettings,
  normalizeSiteUrl,
  resolveHomepageSeo,
  shouldNoindexPath
} from "@/lib/seo/seo-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";

export type SeoCheckSeverity = "pass" | "warning" | "error" | "info";

export type SeoCheckItem = {
  id: string;
  severity: SeoCheckSeverity;
  module: string;
  title: string;
  message: string;
  suggestion?: string;
  href?: string;
  fixHref?: string;
  fixLabel?: string;
};

export type SeoEntityIssue = {
  id: string;
  title: string;
  slug: string;
  status: "通过" | "警告" | "错误";
  issueCount: number;
  suggestions: string[];
  viewHref?: string;
  editHref?: string;
};

type AddCheckInput = Omit<SeoCheckItem, "id" | "severity"> & {
  id?: string;
  ok?: boolean;
  severity?: SeoCheckSeverity;
};

function checkId(module: string, title: string) {
  return `${module}:${title}`;
}

function defaultFixHref(module: string) {
  if (["基础设置", "Sitemap", "Robots", "Metadata", "Open Graph", "Canonical", "多语言 SEO", "结构化数据", "隐私页 noindex"].includes(module)) {
    return "/admin/seo/settings";
  }
  return undefined;
}

function addCheck(items: SeoCheckItem[], input: AddCheckInput) {
  const severity = input.severity ?? (input.ok ? "pass" : "warning");
  items.push({
    id: input.id ?? checkId(input.module, input.title),
    severity,
    module: input.module,
    title: input.title,
    message: input.message,
    suggestion: input.suggestion,
    href: input.href,
    fixHref: input.fixHref ?? (severity === "pass" ? undefined : defaultFixHref(input.module)),
    fixLabel: input.fixLabel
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
  if (hasError) return "错误";
  return issueCount > 0 ? "警告" : "通过";
}

function sitemapPublicPathCount(basePathCount: number, dynamicCount: number, localeCount: number) {
  return (basePathCount + dynamicCount) * localeCount;
}

export async function runSeoHealthCheck() {
  const [settings, defaults, siteSettings, languageSettings, products, posts] = await Promise.all([
    getSeoSettings(),
    getSeoSiteDefaults(),
    getSiteSettings(),
    getSiteLanguageSettings(),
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
  const locales = languageSettings.enabledLocales;
  const defaultLocale = languageSettings.defaultLocale;
  const checks: SeoCheckItem[] = [];
  const canonicalPages = [
    { path: "/", label: "首页" },
    { path: "/products", label: "产品列表" },
    { path: "/blog", label: "Blog 列表" },
    { path: "/about-us", label: "About Us" },
    { path: "/contact-us", label: "Contact Us" }
  ];

  addCheck(checks, {
    id: "site-url",
    module: "基础设置",
    title: "Site URL",
    ok: Boolean(normalizeSiteUrl(siteUrl)),
    severity: normalizeSiteUrl(siteUrl) ? "pass" : "error",
    message: normalizeSiteUrl(siteUrl) ? `Site URL 已设置：${siteUrl}` : "Site URL 格式无效或未设置。",
    suggestion: "请在站点 SEO 设置中填写完整站点 URL，例如 https://example.com。"
  });
  addCheck(checks, {
    id: "site-https",
    module: "基础设置",
    title: "HTTPS",
    ok: isHttpsUrl(siteUrl),
    severity: isHttpsUrl(siteUrl) ? "pass" : "warning",
    message: isHttpsUrl(siteUrl) ? "Site URL 使用 HTTPS。" : "Site URL 未使用 HTTPS。",
    suggestion: "正式站点建议使用 HTTPS，避免搜索引擎和浏览器降权提示。"
  });
  addCheck(checks, {
    module: "基础设置",
    title: "默认 SEO Title",
    ok: Boolean(settings.defaultTitle.trim()),
    message: settings.defaultTitle ? "默认 SEO Title 已设置。" : "默认 SEO Title 未设置。",
    suggestion: "补充默认 Title，可作为缺省 Metadata fallback。"
  });
  addCheck(checks, {
    module: "基础设置",
    title: "默认 SEO Description",
    ok: Boolean(settings.defaultDescription.trim()),
    message: settings.defaultDescription ? "默认 SEO Description 已设置。" : "默认 SEO Description 未设置。",
    suggestion: "补充默认 Description，避免页面描述空白。"
  });
  addCheck(checks, {
    module: "Open Graph",
    title: "默认 OG Image",
    ok: Boolean(settings.defaultOgImage.trim()),
    message: settings.defaultOgImage ? "默认 Open Graph 图片已设置。" : "默认 Open Graph 图片未设置。",
    suggestion: "建议设置默认 Open Graph 图片，避免页面分享时无预览图。"
  });
  addCheck(checks, {
    id: "indexing-enabled",
    module: "基础设置",
    title: "搜索引擎收录",
    ok: settings.indexingEnabled,
    severity: settings.indexingEnabled ? "pass" : "warning",
    message: settings.indexingEnabled ? "搜索引擎收录已开启。" : "搜索引擎收录已关闭，Robots 将阻止全站收录。",
    suggestion: "正式上线时通常需要开启收录。"
  });

  addCheck(checks, {
    id: "sitemap-enabled",
    module: "Sitemap",
    title: "Sitemap 启用",
    ok: settings.sitemap.enabled,
    severity: settings.sitemap.enabled ? "pass" : "warning",
    message: settings.sitemap.enabled ? "Sitemap 已启用。" : "Sitemap 未启用。",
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
    title: "固定公开页",
    ok: enabledFixedPageCount >= 5,
    severity: enabledFixedPageCount >= 5 ? "pass" : "warning",
    message: `固定公开页 Sitemap 开启数量：${enabledFixedPageCount}/5。`,
    suggestion: "建议包含首页、产品、Blog、关于我们、联系我们。"
  });
  addCheck(checks, {
    module: "Sitemap",
    title: "产品详情",
    ok: settings.sitemap.includeProductDetails,
    message: `公开产品数量：${products.length}，进入 Sitemap 的产品数量：${settings.sitemap.includeProductDetails ? products.length : 0}。`
  });
  addCheck(checks, {
    module: "Sitemap",
    title: "Blog 详情",
    ok: settings.sitemap.includeBlogPosts,
    message: `已发布 Blog 数量：${posts.length}，进入 Sitemap 的 Blog 数量：${settings.sitemap.includeBlogPosts ? posts.length : 0}。`
  });
  addCheck(checks, {
    module: "Sitemap",
    title: "多语言 URL",
    ok: locales.length > 1,
    message: `多语言 Sitemap URL 预估数量：${sitemapPublicPathCount(enabledFixedPageCount, products.length + posts.length, locales.length)}。`
  });

  const disallowPaths = settings.robots.enabled ? settings.robots.disallowPaths : ["/admin/", "/account/", "/cart", "/checkout/", "/api/", "/login", "/register"];
  addCheck(checks, {
    id: "robots-enabled",
    module: "Robots",
    title: "Robots 启用",
    ok: settings.robots.enabled,
    message: settings.robots.enabled ? "robots.txt 自动生成已启用。" : "robots.txt 设置未启用，将使用默认规则。"
  });
  addCheck(checks, {
    id: "robots-sitemap",
    module: "Robots",
    title: "Sitemap 声明",
    ok: settings.robots.includeSitemap,
    message: settings.robots.includeSitemap ? "Robots 会声明 Sitemap 地址。" : "Robots 未声明 Sitemap 地址。",
    href: `${siteUrl}/robots.txt`
  });
  ["/admin/", "/account/", "/checkout/", "/api/"].forEach((path) => {
    addCheck(checks, {
      module: "Robots",
      title: `禁止 ${path}`,
      ok: hasDisallowPath(disallowPaths, path),
      severity: hasDisallowPath(disallowPaths, path) ? "pass" : "error",
      message: hasDisallowPath(disallowPaths, path) ? `${path} 已在 robots disallow。` : `${path} 未在 robots disallow。`,
      suggestion: "隐私或后台路径不应被搜索引擎索引。"
    });
  });
  ["/products", "/blog", ...locales.flatMap((locale) => [`/${locale}/products`, `/${locale}/blog`])].forEach((path) => {
    addCheck(checks, {
      module: "Robots",
      title: `未误封 ${path}`,
      ok: !hasDisallowPath(disallowPaths, path),
      severity: !hasDisallowPath(disallowPaths, path) ? "pass" : "error",
      message: !hasDisallowPath(disallowPaths, path) ? `${path} 没有被 Robots 误封。` : `${path} 可能被 Robots 误封。`
    });
  });

  for (const locale of locales) {
    const homepage = resolveHomepageSeo(settings, siteSettings.homeSeoSettings, locale);
    const configuredHomepage = settings.home.locales[locale];
    const homeTitleStatus = titleLengthStatus(configuredHomepage.title);
    const homeDescriptionStatus = descriptionLengthStatus(configuredHomepage.metaDescription);
    addCheck(checks, {
      id: `homepage-title:${locale}`,
      module: "Metadata",
      title: `首页 Title（${locale}）`,
      ok: homeTitleStatus === "ok",
      severity: homeTitleStatus === "missing"
        ? (homepage.title ? "warning" : "error")
        : homeTitleStatus === "warning" ? "warning" : "pass",
      message: homeTitleStatus === "ok"
        ? `${locale} 首页 Title 长度合理（${configuredHomepage.title.length} 个字符）。`
        : homeTitleStatus === "missing" && homepage.title
          ? `${locale} 首页 Title 未单独配置，当前使用回退值。`
          : `${locale} 首页 Title ${homeTitleStatus === "missing" ? "缺失" : `长度不理想（${configuredHomepage.title.length} 个字符）`}。`,
      suggestion: "请在站点 SEO 设置的首页 SEO 区域补充当前语言标题。",
      fixHref: "/admin/seo/settings#homepage-seo"
    });
    addCheck(checks, {
      id: `homepage-description:${locale}`,
      module: "Metadata",
      title: `首页 Description（${locale}）`,
      ok: homeDescriptionStatus === "ok",
      severity: homeDescriptionStatus === "missing"
        ? (homepage.metaDescription ? "warning" : "error")
        : homeDescriptionStatus === "warning" ? "warning" : "pass",
      message: homeDescriptionStatus === "ok"
        ? `${locale} 首页 Description 长度合理（${configuredHomepage.metaDescription.length} 个字符）。`
        : homeDescriptionStatus === "missing" && homepage.metaDescription
          ? `${locale} 首页 Description 未单独配置，当前使用回退值。`
          : `${locale} 首页 Description ${homeDescriptionStatus === "missing" ? "缺失" : `长度不理想（${configuredHomepage.metaDescription.length} 个字符）`}。`,
      suggestion: "请在站点 SEO 设置的首页 SEO 区域补充当前语言描述。",
      fixHref: "/admin/seo/settings#homepage-seo"
    });
    addCheck(checks, {
      id: `homepage-og-image:${locale}`,
      module: "Open Graph",
      title: `首页 OG 图片（${locale}）`,
      ok: Boolean(homepage.ogImageUrl),
      severity: homepage.ogImageUrl ? "pass" : "warning",
      message: homepage.ogImageUrl ? `${locale} 首页可解析到 OG 图片。` : `${locale} 首页没有可用的 OG 图片。`,
      suggestion: "请设置当前语言、English 或全站默认 OG 图片。",
      fixHref: "/admin/seo/settings#homepage-seo"
    });
    const homeAlternates = buildMetadataAlternates("/", locale, siteUrl, undefined, languageSettings);
    const expectedCanonical = absoluteUrl(buildLocalizedPath("/", locale), siteUrl);
    addCheck(checks, {
      id: `canonical-home:${locale}`,
      module: "Canonical",
      title: `首页 Canonical（${locale}）`,
      ok: homeAlternates.canonical === expectedCanonical,
      message: `${locale} 首页 Canonical 生成地址：${homeAlternates.canonical}`,
      fixHref: "/admin/seo/settings#homepage-seo"
    });
  }
  addCheck(checks, {
    module: "Metadata",
    title: "固定页面 Metadata",
    severity: "info",
    message: "产品列表、Blog、About Us 和 Contact Us 的实际 Metadata 建议通过“线上站点验证”确认。"
  });

  canonicalPages.forEach((page) => {
    if (page.path === "/") return;
    const alternates = buildMetadataAlternates(page.path, defaultLocale, siteUrl, undefined, languageSettings);
    addCheck(checks, {
      module: "Canonical",
      title: `${page.label} Canonical`,
      ok: Boolean(alternates.canonical?.startsWith(siteUrl)) && !alternates.canonical.includes("?"),
      message: `${page.label} Canonical 生成地址：${alternates.canonical}`
    });
  });

  const homeLanguages = buildAlternateLanguages("/", siteUrl, undefined, languageSettings);
  const productLanguages = buildAlternateLanguages("/products/example", siteUrl, undefined, languageSettings);
  const blogLanguages = buildAlternateLanguages("/blog/example", siteUrl, undefined, languageSettings);
  addCheck(checks, {
    module: "多语言 SEO",
    title: "语言列表",
    ok: locales.length > 1 && locales.includes(defaultLocale),
    message: `当前语言：${locales.join(", ")}；默认无前缀语言：${defaultLocale}。`
  });
  addCheck(checks, {
    module: "多语言 SEO",
    title: "x-default",
    ok: Boolean(homeLanguages?.["x-default"]),
    message: homeLanguages?.["x-default"] ? `x-default 已配置：${homeLanguages["x-default"]}` : "x-default 未生成。"
  });
  addCheck(checks, {
    module: "多语言 SEO",
    title: "hreflang 生成",
    ok: Boolean(homeLanguages && productLanguages && blogLanguages),
    message: "首页、产品页、Blog 页可生成 Hreflang。"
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
    module: "结构化数据",
    title: "Organization JSON-LD",
    ok: Boolean(organizationJsonLd),
    message: organizationJsonLd ? "首页可生成 Organization JSON-LD。" : "Organization JSON-LD 生成条件不足。"
  });
  addCheck(checks, {
    module: "结构化数据",
    title: "WebSite JSON-LD",
    ok: Boolean(websiteJsonLd),
    message: websiteJsonLd ? "首页可生成 WebSite JSON-LD。" : "WebSite JSON-LD 生成条件不足。"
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
    module: "结构化数据",
    title: "Product JSON-LD",
    ok: Boolean(productJsonLd && (productJsonLd as Record<string, unknown>).offers),
    message: productJsonLd ? "产品详情可生成 Product JSON-LD 并包含 Offer。" : "目前没有可检查的公开产品。"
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
    module: "结构化数据",
    title: "Article JSON-LD",
    ok: Boolean(articleJsonLd),
    message: articleJsonLd ? "Blog 详情可生成 Article/BlogPosting JSON-LD。" : "目前没有可检查的已发布 Blog。"
  });
  addCheck(checks, {
    module: "结构化数据",
    title: "Breadcrumb JSON-LD",
    ok: Boolean(buildBreadcrumbJsonLd({
      items: [
        { name: "Home", path: "/" },
        { name: "Products", path: "/products" }
      ],
      siteUrl
    })),
    message: "产品 / Blog 可生成 Breadcrumb JSON-LD。"
  });
  addCheck(checks, {
    module: "结构化数据",
    title: "清理空字段",
    ok: cleanJsonLd({ a: "", b: undefined, c: null, d: "ok" }) !== undefined,
    message: "JSON-LD helper 会清理 undefined / null / 空字段。"
  });

  const privatePaths = ["/admin", "/account", "/cart", "/checkout", "/checkout/payment", "/api", "/login", "/register", "/order-lookup/result/example"];
  privatePaths.forEach((path) => {
    const inNoindex = shouldNoindexPath(path, settings);
    const inRobots = hasDisallowPath(disallowPaths, path);
    const inSitemap = Boolean(buildSitemapAlternates(path, siteUrl));
    addCheck(checks, {
      id: `privacy-noindex:${path}`,
      module: "隐私页 noindex",
      title: path,
      ok: (inNoindex || inRobots) && !inSitemap,
      severity: (inNoindex || inRobots) && !inSitemap ? "pass" : "error",
      message: `${path} Robots：${inRobots ? "已禁止" : "未禁止"}；Noindex：${inNoindex ? "已配置" : "未配置"}；Sitemap：${inSitemap ? "可能进入" : "未进入"}。`,
      suggestion: "隐私页应通过 Robots/Noindex 控制，且不得进入 Sitemap。"
    });
  });

  const productIssues: SeoEntityIssue[] = products.map((product) => {
    const translation = product.translations.find((item) => item.locale === defaultLocale) ?? product.translations[0];
    const suggestions = [
      !translation?.name ? "缺少产品标题" : "",
      !translation?.shortDescription ? "缺少产品短描述" : "",
      !translation?.description ? "缺少产品描述" : "",
      !product.images[0]?.url ? "缺少产品主图 / OG 图片" : "",
      !translation?.slug ? "缺少本地化 Slug" : "",
      product.basePriceCents <= BigInt(0) ? "产品价格不理想" : "",
      locales.some((locale) => !product.translations.some((item) => item.locale === locale)) ? "部分语言缺少产品翻译" : ""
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
      !post.title ? "缺少文章标题" : "",
      !post.excerpt ? "缺少 excerpt / SEO 摘要" : "",
      !post.content ? "缺少文章正文" : "",
      !post.coverImageUrl ? "缺少封面图 / OG 图片" : "",
      !post.slug ? "缺少 Slug" : "",
      !post.publishedAt ? "缺少发布时间" : "",
      !post.seoTitle ? "建议补充 SEO Title" : "",
      !post.seoDescription ? "建议补充 SEO Description" : ""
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
