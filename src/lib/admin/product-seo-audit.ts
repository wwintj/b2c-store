import type { Locale } from "@/i18n/routing";
import { visibleProductDetailSections } from "@/lib/product-detail-sections";
import type { ProductPublishChecklistImage, ProductPublishChecklistInput } from "@/lib/product-publish-checklist";
import { mediaSeoEntryForLocale } from "@/lib/media-localized-seo";

export type ProductSeoAuditItemStatus = "pass" | "warning" | "fail" | "info";
export type ProductSeoAuditSeverity = "critical" | "recommended" | "info";
export type ProductSeoAuditOverallStatus = "Excellent" | "Good" | "Needs improvement" | "Poor";

export type ProductSeoAuditItem = {
  id: string;
  title: string;
  status: ProductSeoAuditItemStatus;
  severity: ProductSeoAuditSeverity;
  category: string;
  message: string;
  suggestion?: string;
};

export type ProductSeoAuditResult = {
  score: number;
  status: ProductSeoAuditOverallStatus;
  statusLabel: string;
  summary: {
    critical: number;
    recommended: number;
    info: number;
    passed: number;
  };
  groups: {
    critical: ProductSeoAuditItem[];
    recommended: ProductSeoAuditItem[];
    info: ProductSeoAuditItem[];
    seoOutput: ProductSeoAuditItem[];
  };
};

type WeightedAuditItem = ProductSeoAuditItem & {
  weight: number;
  earned: number;
};

const localeNames: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function hasText(value: unknown) {
  return text(value).length > 0;
}

function item({
  id,
  title,
  status,
  severity,
  category,
  message,
  suggestion,
  weight,
  earned
}: ProductSeoAuditItem & { weight: number; earned?: number }): WeightedAuditItem {
  const defaultEarned = status === "pass" || status === "info" ? weight : status === "warning" ? weight * 0.5 : 0;
  return {
    id,
    title,
    status,
    severity,
    category,
    message,
    suggestion,
    weight,
    earned: earned ?? defaultEarned
  };
}

function lengthStatus(value: string, min: number, max: number) {
  const length = text(value).length;
  if (!length) return "missing";
  if (length < min) return "short";
  if (length > max) return "long";
  return "ok";
}

function validSlug(value: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

function suspiciousSlug(value: string) {
  return /^[a-z0-9]{16,}$/.test(value) || value.length > 80;
}

function primaryImage(images: ProductPublishChecklistImage[]) {
  return images.find((image) => image.isPrimary) || images[0];
}

function translatedValue(input: ProductPublishChecklistInput, locale: Locale) {
  if (locale === "en") {
    return {
      name: input.title,
      shortDescription: input.shortDescription,
      description: input.description,
      slug: input.slug,
      seoTitle: input.seoTitle,
      metaDescription: input.seoDescription
    };
  }

  return {
    name: input.translations[locale]?.name ?? "",
    shortDescription: input.translations[locale]?.shortDescription ?? "",
    description: input.translations[locale]?.description ?? "",
    slug: input.translations[locale]?.slug ?? "",
    seoTitle: input.translations[locale]?.seoTitle ?? "",
    metaDescription: input.translations[locale]?.metaDescription ?? ""
  };
}

function enabledLocaleList(input: ProductPublishChecklistInput) {
  const locales = input.enabledLocales.length ? input.enabledLocales : [input.defaultLocale];
  return Array.from(new Set(locales));
}

function buildBasicItems(input: ProductPublishChecklistInput): WeightedAuditItem[] {
  const titleLength = text(input.title).length;
  const slug = text(input.slug);
  const descriptionLength = text(input.description).length;

  return [
    hasText(input.title)
      ? item({
          id: "basic-title",
          title: "产品标题",
          status: titleLength < 8 ? "warning" : "pass",
          severity: titleLength < 8 ? "recommended" : "critical",
          category: "基础信息",
          message: titleLength < 8 ? "标题已填写，但偏短。" : "标题已填写。",
          suggestion: titleLength < 8 ? "建议标题能清楚表达产品类型、用途或核心卖点。" : undefined,
          weight: 4
        })
      : item({
          id: "basic-title",
          title: "产品标题",
          status: "fail",
          severity: "critical",
          category: "基础信息",
          message: "产品标题为空。",
          suggestion: "请填写清楚的产品标题。",
          weight: 4
        }),
    slug
      ? item({
          id: "basic-slug",
          title: "Slug",
          status: validSlug(slug) && !suspiciousSlug(slug) ? "pass" : "warning",
          severity: validSlug(slug) && !suspiciousSlug(slug) ? "critical" : "recommended",
          category: "基础信息",
          message: validSlug(slug) && !suspiciousSlug(slug) ? "Slug 格式适合 URL。" : "Slug 已填写，但格式或长度不够理想。",
          suggestion: validSlug(slug) && !suspiciousSlug(slug) ? undefined : "建议使用小写英文、数字和短横线，避免随机长字符串。",
          weight: 4
        })
      : item({
          id: "basic-slug",
          title: "Slug",
          status: "fail",
          severity: "critical",
          category: "基础信息",
          message: "Slug 为空。",
          suggestion: "请填写唯一且可读的产品 URL slug。",
          weight: 4
        }),
    hasText(input.shortDescription)
      ? item({
          id: "basic-short-description",
          title: "短描述",
          status: "pass",
          severity: "critical",
          category: "基础信息",
          message: "短描述已填写。",
          weight: 4
        })
      : item({
          id: "basic-short-description",
          title: "短描述",
          status: "fail",
          severity: "critical",
          category: "基础信息",
          message: "短描述为空。",
          suggestion: "建议填写一段用于产品卡片和详情页摘要的卖点文案。",
          weight: 4
        }),
    hasText(input.description)
      ? item({
          id: "basic-description",
          title: "详情描述",
          status: descriptionLength < 120 ? "warning" : "pass",
          severity: descriptionLength < 120 ? "recommended" : "critical",
          category: "基础信息",
          message: descriptionLength < 120 ? "详情描述已填写，但内容偏短。" : "详情描述内容较完整。",
          suggestion: descriptionLength < 120 ? "建议补充产品用途、规格、交付、售后或采购说明。" : undefined,
          weight: 4
        })
      : item({
          id: "basic-description",
          title: "详情描述",
          status: "fail",
          severity: "critical",
          category: "基础信息",
          message: "详情描述为空。",
          suggestion: "请补充产品详情，帮助 SEO 收录和客户决策。",
          weight: 4
        }),
    hasText(input.categoryId)
      ? item({
          id: "basic-category",
          title: "产品分类",
          status: "pass",
          severity: "recommended",
          category: "基础信息",
          message: "已选择产品分类。",
          weight: 2
        })
      : item({
          id: "basic-category",
          title: "产品分类",
          status: "warning",
          severity: "recommended",
          category: "基础信息",
          message: "产品未选择分类。",
          suggestion: "建议选择分类，方便分类页和导航筛选。",
          weight: 2
        }),
    item({
      id: "basic-status",
      title: "产品类型 / 状态",
      status: input.status === "DRAFT" ? "info" : "pass",
      severity: "info",
      category: "基础信息",
      message: `${input.productType || "PHYSICAL"} / ${input.status || "DRAFT"}。${input.status === "DRAFT" ? "草稿不会公开显示。" : "状态正常。"}`,
      weight: 2,
      earned: 2
    })
  ];
}

function buildSeoItems(input: ProductPublishChecklistInput): WeightedAuditItem[] {
  const titleStatus = lengthStatus(input.seoTitle, 20, 70);
  const descriptionStatus = lengthStatus(input.seoDescription, 80, 160);

  return [
    titleStatus === "ok"
      ? item({
          id: "seo-title",
          title: "SEO title",
          status: "pass",
          severity: "recommended",
          category: "SEO 元信息",
          message: "SEO title 长度合理。",
          weight: 7
        })
      : item({
          id: "seo-title",
          title: "SEO title",
          status: "warning",
          severity: "recommended",
          category: "SEO 元信息",
          message: titleStatus === "missing" ? "SEO title 未填写。" : `SEO title 偏${titleStatus === "short" ? "短" : "长"}。`,
          suggestion: "建议填写 20–70 字符的搜索标题。",
          weight: 7
        }),
    hasText(input.seoFocusKeyword)
      ? item({
          id: "seo-focus-keyword",
          title: "Focus keyword",
          status: "pass",
          severity: "recommended",
          category: "SEO 元信息",
          message: "Focus keyword 已填写。",
          weight: 5
        })
      : item({
          id: "seo-focus-keyword",
          title: "Focus keyword",
          status: "warning",
          severity: "recommended",
          category: "SEO 元信息",
          message: "Focus keyword 未填写。",
          suggestion: "建议填写一个核心关键词，便于后续 SEO 质检。",
          weight: 5
        }),
    descriptionStatus === "ok"
      ? item({
          id: "seo-meta-description",
          title: "Meta description",
          status: "pass",
          severity: "critical",
          category: "SEO 元信息",
          message: "Meta description 长度合理。",
          weight: 8
        })
      : item({
          id: "seo-meta-description",
          title: "Meta description",
          status: descriptionStatus === "missing" ? "fail" : "warning",
          severity: descriptionStatus === "missing" ? "critical" : "recommended",
          category: "SEO 元信息",
          message: descriptionStatus === "missing" ? "Meta description 未填写。" : `Meta description 偏${descriptionStatus === "short" ? "短" : "长"}。`,
          suggestion: "建议填写 80–160 字符的摘要。",
          weight: 8
        }),
    validSlug(text(input.slug))
      ? item({
          id: "seo-slug",
          title: "SEO URL slug",
          status: "pass",
          severity: "recommended",
          category: "SEO 元信息",
          message: "Slug 可读性正常。",
          weight: 5
        })
      : item({
          id: "seo-slug",
          title: "SEO URL slug",
          status: "warning",
          severity: "recommended",
          category: "SEO 元信息",
          message: "Slug 不够适合作为 SEO URL。",
          suggestion: "建议使用简短、可读、含关键词的小写 slug。",
          weight: 5
        })
  ];
}

function buildImageItems(input: ProductPublishChecklistInput): WeightedAuditItem[] {
  const images = input.images || [];
  const mainImage = primaryImage(images);
  const enabledLocales = enabledLocaleList(input);
  const mainDefaultAlt = mainImage ? mediaSeoEntryForLocale(mainImage.localizedSeo, input.defaultLocale).alt : "";
  const localeItems = enabledLocales.map((locale) => {
    const entries = images.map((image) => mediaSeoEntryForLocale(image.localizedSeo, locale));
    const altCount = entries.filter((entry) => hasText(entry.alt)).length;
    const missingDetails = entries.reduce((total, entry) => total + [entry.title, entry.caption, entry.description].filter((value) => !hasText(value)).length, 0);
    const isDefault = locale === input.defaultLocale;
    return item({
      id: `image-localized-${locale}`,
      title: `${localeNames[locale]} 图片 SEO`,
      status: images.length > 0 && altCount === images.length && missingDetails === 0 ? "pass" : images.length ? "warning" : "info",
      severity: images.length ? "recommended" : "info",
      category: "图片 SEO 多语言覆盖",
      message: images.length
        ? `${localeNames[locale]}：${altCount} / ${images.length} 张 ALT 已完成${missingDetails ? `；Title / Caption / Description 共缺 ${missingDetails} 项` : ""}。`
        : "暂无图片，无法统计本地化图片 SEO。",
      suggestion: images.length && (altCount < images.length || missingDetails > 0)
        ? `${isDefault ? "默认语言" : "当前启用语言"}图片 SEO 使用 fallback 不等于本地化已完成，请在产品图片区域补充。`
        : undefined,
      weight: 3,
      earned: images.length ? undefined : 0
    });
  });
  const legacyFallbackCount = images.filter((image) => {
    const entry = mediaSeoEntryForLocale(image.localizedSeo, input.defaultLocale);
    return !entry.alt && (hasText(image.alt) || hasText(image.title) || hasText(image.caption) || hasText(image.description));
  }).length;
  const badFileNameCount = images.filter((image) => !hasText(image.recommendedFileName)).length;

  return [
    images.length
      ? item({
          id: "image-count",
          title: "Product images",
          status: "pass",
          severity: "critical",
          category: "图片 SEO",
          message: `当前有 ${images.length} 张产品图片。`,
          weight: 4
        })
      : item({
          id: "image-count",
          title: "Product images",
          status: "fail",
          severity: "critical",
          category: "图片 SEO",
          message: "产品没有图片。",
          suggestion: input.productId ? "请上传至少 1 张产品主图。" : "新建产品保存后可上传产品图片。",
          weight: 4
        }),
    mainImage?.isPrimary
      ? item({
          id: "image-primary",
          title: "主图",
          status: "pass",
          severity: "critical",
          category: "图片 SEO",
          message: "主图已设置。",
          weight: 4
        })
      : item({
          id: "image-primary",
          title: "主图",
          status: images.length ? "warning" : "fail",
          severity: images.length ? "recommended" : "critical",
          category: "图片 SEO",
          message: images.length ? "尚未明确设置主图。" : "缺少主图。",
          suggestion: images.length ? "建议在产品图片区域选择一张主图。" : "请先上传产品图片。",
          weight: 4
        }),
    mainImage && hasText(mainDefaultAlt)
      ? item({
          id: "image-primary-alt",
          title: `默认语言主图 ALT（${localeNames[input.defaultLocale]}）`,
          status: "pass",
          severity: "critical",
          category: "图片 SEO",
          message: "默认语言主图 ALT 已本地化填写。",
          weight: 4
        })
      : item({
          id: "image-primary-alt",
          title: `默认语言主图 ALT（${localeNames[input.defaultLocale]}）`,
          status: "fail",
          severity: "critical",
          category: "图片 SEO",
          message: "默认语言主图缺少本地化 ALT。",
          suggestion: "请为主图填写默认语言 ALT；旧版全局 fallback 不计为本地化完成。",
          weight: 4
        }),
    ...localeItems,
    legacyFallbackCount
      ? item({
          id: "image-legacy-fallback",
          title: "旧版图片 SEO fallback",
          status: "info",
          severity: "info",
          category: "图片 SEO 多语言覆盖",
          message: `${legacyFallbackCount} 张图片的默认语言仍会使用旧版全局信息 fallback。`,
          suggestion: "旧数据仍可正常展示；保存对应语言后会建立明确的本地化内容。",
          weight: 0
        })
      : item({
          id: "image-legacy-fallback",
          title: "旧版图片 SEO fallback",
          status: "pass",
          severity: "info",
          category: "图片 SEO 多语言覆盖",
          message: "默认语言不依赖旧版全局图片 SEO fallback。",
          weight: 0
        }),
    badFileNameCount
      ? item({
          id: "image-file-name",
          title: "Recommended File Name",
          status: "warning",
          severity: "recommended",
          category: "图片 SEO",
          message: `${badFileNameCount} 张图片尚未填写建议文件名。`,
          suggestion: "建议使用简短、小写英文与短横线。该字段保持全局单值。",
          weight: 3
        })
      : item({
          id: "image-file-name",
          title: "Recommended File Name",
          status: images.length ? "pass" : "info",
          severity: "recommended",
          category: "图片 SEO",
          message: images.length ? "所有图片均有建议文件名。" : "暂无图片。",
          weight: 3,
          earned: images.length ? undefined : 0
        })
  ];
}

function buildDetailSectionItems(input: ProductPublishChecklistInput): WeightedAuditItem[] {
  const visible = visibleProductDetailSections(input.detailSections);
  const faqCount = visible.faqs.length;

  return [
    visible.highlights.length >= 2
      ? item({
          id: "detail-highlights",
          title: "Highlights",
          status: "pass",
          severity: "recommended",
          category: "内容结构",
          message: `已有 ${visible.highlights.length} 条亮点。`,
          weight: 5
        })
      : item({
          id: "detail-highlights",
          title: "Highlights",
          status: "warning",
          severity: "recommended",
          category: "内容结构",
          message: visible.highlights.length === 1 ? "只有 1 条亮点。" : "尚未填写亮点。",
          suggestion: "建议至少补充 2 条产品亮点。",
          weight: 5
        }),
    visible.specifications.length >= 3
      ? item({
          id: "detail-specifications",
          title: "Specifications",
          status: "pass",
          severity: "recommended",
          category: "内容结构",
          message: `已有 ${visible.specifications.length} 条规格参数。`,
          weight: 5
        })
      : item({
          id: "detail-specifications",
          title: "Specifications",
          status: "warning",
          severity: "recommended",
          category: "内容结构",
          message: visible.specifications.length ? "规格参数偏少。" : "尚未填写规格参数。",
          suggestion: input.productType === "SERVICE" ? "服务产品可按需填写规格；实体产品建议补齐。" : "建议至少填写 3 条规格参数。",
          weight: 5
        }),
    visible.applications.length >= 2
      ? item({
          id: "detail-applications",
          title: "Applications",
          status: "pass",
          severity: "recommended",
          category: "内容结构",
          message: `已有 ${visible.applications.length} 条应用场景。`,
          weight: 5
        })
      : item({
          id: "detail-applications",
          title: "Applications",
          status: "warning",
          severity: "recommended",
          category: "内容结构",
          message: visible.applications.length === 1 ? "只有 1 条应用场景。" : "尚未填写应用场景。",
          suggestion: "建议至少补充 2 条应用场景或适用行业。",
          weight: 5
        }),
    faqCount >= 2
      ? item({
          id: "detail-faqs",
          title: "FAQs",
          status: "pass",
          severity: "recommended",
          category: "内容结构",
          message: `已有 ${faqCount} 条可见 FAQ，FAQPage JSON-LD 将会输出。`,
          weight: 5
        })
      : item({
          id: "detail-faqs",
          title: "FAQs",
          status: "warning",
          severity: "recommended",
          category: "内容结构",
          message: faqCount === 1 ? "只有 1 条可见 FAQ。" : "没有可见 FAQ。",
          suggestion: faqCount === 0
            ? "由于没有可见 FAQ，FAQPage JSON-LD 不会输出。"
            : "建议至少补充 2 条 FAQ，让 FAQPage JSON-LD 更完整。",
          weight: 5
        }),
    input.detailSections.inquiry.enabled && hasText(input.detailSections.inquiry.buttonText) && hasText(input.detailSections.inquiry.buttonLink)
      ? item({
          id: "detail-inquiry",
          title: "Inquiry CTA",
          status: "pass",
          severity: "info",
          category: "内容结构",
          message: "询盘 CTA 配置完整。",
          weight: 5
        })
      : item({
          id: "detail-inquiry",
          title: "Inquiry CTA",
          status: "info",
          severity: "info",
          category: "内容结构",
          message: "询盘 CTA 未完整配置。",
          suggestion: "如果该产品用于 B2B 展示，建议配置 Request a Quote 入口。",
          weight: 5,
          earned: input.cartEnabled ? 5 : 2.5
        })
  ];
}

function buildLanguageItems(input: ProductPublishChecklistInput): WeightedAuditItem[] {
  const locales = enabledLocaleList(input);
  const checks = locales.flatMap((locale) => {
    const value = translatedValue(input, locale);
    const label = `${localeNames[locale]} / ${locale}`;

    return [
      hasText(value.name)
        ? item({
            id: `language-${locale}-name`,
            title: `${label} title`,
            status: "pass",
            severity: "recommended",
            category: "多语言完整度",
            message: "标题已填写。",
            weight: 1
          })
        : item({
            id: `language-${locale}-name`,
            title: `${label} title`,
            status: "warning",
            severity: "recommended",
            category: "多语言完整度",
            message: "标题缺失。",
            suggestion: "启用语言建议补齐产品名称。",
            weight: 1
          }),
      hasText(value.shortDescription)
        ? item({
            id: `language-${locale}-short-description`,
            title: `${label} short description`,
            status: "pass",
            severity: "recommended",
            category: "多语言完整度",
            message: "短描述已填写。",
            weight: 1
          })
        : item({
            id: `language-${locale}-short-description`,
            title: `${label} short description`,
            status: "warning",
            severity: "recommended",
            category: "多语言完整度",
            message: "短描述缺失。",
            suggestion: "启用语言建议补齐短描述。",
            weight: 1
          }),
      hasText(value.description)
        ? item({
            id: `language-${locale}-description`,
            title: `${label} description`,
            status: "pass",
            severity: "recommended",
            category: "多语言完整度",
            message: "详情描述已填写。",
            weight: 1
          })
        : item({
            id: `language-${locale}-description`,
            title: `${label} description`,
            status: "warning",
            severity: "recommended",
            category: "多语言完整度",
            message: "详情描述缺失。",
            suggestion: "启用语言建议补齐详情描述。",
            weight: 1
          }),
      hasText(value.slug)
        ? item({ id: `language-${locale}-slug`, title: `${label} slug`, status: "pass", severity: "recommended", category: "多语言 SEO", message: "本地化 Slug 已填写。", weight: 1 })
        : item({ id: `language-${locale}-slug`, title: `${label} slug`, status: "warning", severity: "recommended", category: "多语言 SEO", message: "本地化 Slug 缺失。", suggestion: "建议填写当前语言的自然 ASCII Slug。", weight: 1 }),
      hasText(value.seoTitle)
        ? item({ id: `language-${locale}-seo-title`, title: `${label} SEO title`, status: "pass", severity: "recommended", category: "多语言 SEO", message: "SEO Title 已填写。", weight: 1 })
        : item({ id: `language-${locale}-seo-title`, title: `${label} SEO title`, status: "warning", severity: "recommended", category: "多语言 SEO", message: "SEO Title 缺失。", weight: 1 }),
      hasText(value.metaDescription)
        ? item({ id: `language-${locale}-meta-description`, title: `${label} meta description`, status: "pass", severity: "recommended", category: "多语言 SEO", message: "Meta Description 已填写。", weight: 1 })
        : item({ id: `language-${locale}-meta-description`, title: `${label} meta description`, status: "warning", severity: "recommended", category: "多语言 SEO", message: "Meta Description 缺失。", weight: 1 })
    ];
  });

  const totalWeight = checks.reduce((sum, entry) => sum + entry.weight, 0);
  const normalizedFactor = totalWeight > 0 ? 10 / totalWeight : 0;

  return checks.map((entry) => ({
    ...entry,
    weight: entry.weight * normalizedFactor,
    earned: entry.earned * normalizedFactor
  }));
}

function buildSeoOutputItems(input: ProductPublishChecklistInput): WeightedAuditItem[] {
  const visible = visibleProductDetailSections(input.detailSections);
  const productReady = hasText(input.title) && hasText(input.slug);
  const faqReady = visible.faqs.length > 0;

  return [
    item({
      id: "output-product-jsonld",
      title: "Product JSON-LD",
      status: productReady ? "pass" : "warning",
      severity: productReady ? "info" : "recommended",
      category: "SEO Output",
      message: productReady ? "Ready：标题和 slug 已具备。" : "Needs data：标题或 slug 缺失。",
      weight: 0,
      earned: 0
    }),
    item({
      id: "output-breadcrumb-jsonld",
      title: "BreadcrumbList JSON-LD",
      status: "pass",
      severity: "info",
      category: "SEO Output",
      message: "Ready：产品详情页会输出面包屑结构化数据。",
      weight: 0,
      earned: 0
    }),
    item({
      id: "output-faq-jsonld",
      title: "FAQPage JSON-LD",
      status: faqReady ? "pass" : "warning",
      severity: faqReady ? "info" : "recommended",
      category: "SEO Output",
      message: faqReady
        ? `Ready：当前有 ${visible.faqs.length} 条可见 FAQ。`
        : "Not generated：由于没有可见 FAQ，FAQPage JSON-LD 不会输出。",
      weight: 0,
      earned: 0
    })
  ];
}

function overallStatus(score: number): ProductSeoAuditOverallStatus {
  if (score >= 90) return "Excellent";
  if (score >= 70) return "Good";
  if (score >= 50) return "Needs improvement";
  return "Poor";
}

function statusLabel(status: ProductSeoAuditOverallStatus) {
  if (status === "Excellent") return "Excellent / 优秀";
  if (status === "Good") return "Good / 良好";
  if (status === "Needs improvement") return "Needs improvement / 需要优化";
  return "Poor / 较差";
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function buildProductSeoAudit(input: ProductPublishChecklistInput): ProductSeoAuditResult {
  const weightedItems = [
    ...buildBasicItems(input),
    ...buildSeoItems(input),
    ...buildImageItems(input),
    ...buildDetailSectionItems(input),
    ...buildLanguageItems(input),
    ...buildSeoOutputItems(input)
  ];
  const scoreWeight = weightedItems.reduce((sum, entry) => sum + entry.weight, 0);
  const earned = weightedItems.reduce((sum, entry) => sum + entry.earned, 0);
  const score = scoreWeight > 0 ? clampScore((earned / scoreWeight) * 100) : 0;
  const status = overallStatus(score);
  const items = weightedItems.map((entry) => ({
    id: entry.id,
    title: entry.title,
    status: entry.status,
    severity: entry.severity,
    category: entry.category,
    message: entry.message,
    suggestion: entry.suggestion
  }));
  const seoOutput = items.filter((entry) => entry.category === "SEO Output");
  const nonOutputItems = items.filter((entry) => entry.category !== "SEO Output");
  const critical = nonOutputItems.filter((entry) => entry.severity === "critical" && entry.status !== "pass");
  const recommended = nonOutputItems.filter((entry) => entry.severity === "recommended" && entry.status !== "pass");
  const info = nonOutputItems.filter((entry) => entry.severity === "info" || entry.status === "pass");

  return {
    score,
    status,
    statusLabel: statusLabel(status),
    summary: {
      critical: critical.length,
      recommended: recommended.length,
      info: items.filter((entry) => entry.severity === "info").length,
      passed: items.filter((entry) => entry.status === "pass").length
    },
    groups: {
      critical,
      recommended,
      info,
      seoOutput
    }
  };
}
