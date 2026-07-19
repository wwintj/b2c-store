import type { Locale } from "@/i18n/routing";
import {
  defaultProductDetailSections,
  visibleProductDetailSections,
  type ProductDetailSections
} from "@/lib/product-detail-sections";

export type ProductPublishChecklistStatus = "passed" | "warning" | "failed" | "skipped";
export type ProductPublishChecklistSeverity = "blocker" | "warning" | "info";
export type ProductPublishChecklistOverallStatus = "ready" | "needs_attention" | "not_ready";

export type ProductPublishChecklistItem = {
  id: string;
  label: string;
  status: ProductPublishChecklistStatus;
  severity: ProductPublishChecklistSeverity;
  details: string;
  suggestion?: string;
  targetId?: string;
};

export type ProductPublishChecklistGroup = {
  id: string;
  title: string;
  description: string;
  items: ProductPublishChecklistItem[];
};

export type ProductPublishChecklistResult = {
  overallStatus: ProductPublishChecklistOverallStatus;
  label: string;
  summary: {
    blockers: number;
    warnings: number;
    passed: number;
    skipped: number;
  };
  groups: ProductPublishChecklistGroup[];
};

export type ProductPublishChecklistImage = {
  id?: string;
  url?: string;
  alt?: string | null;
  fileName?: string;
  title?: string;
  caption?: string;
  description?: string;
  recommendedFileName?: string;
  isPrimary?: boolean;
  imageOptimization?: unknown;
};

export type ProductPublishChecklistMedia = {
  id?: string;
  kind: "video" | "attachment";
  fileName?: string;
  url?: string;
};

export type ProductPublishChecklistContactReadiness = {
  formEnabled: boolean;
  hasContactEmail: boolean;
  hasPhone: boolean;
  hasWhatsapp: boolean;
  hasWechat: boolean;
  hasAnyContactEntry: boolean;
};

export type ProductPublishChecklistInput = {
  productId?: string;
  status: string;
  productType: string;
  title: string;
  slug: string;
  categoryId: string;
  shortDescription: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  seoFocusKeyword: string;
  seoTags: string;
  basePrice: string;
  trackInventory: boolean;
  stockQuantity: number;
  allowBackorder: boolean;
  imageUrl: string;
  images: ProductPublishChecklistImage[];
  media: ProductPublishChecklistMedia[];
  translations: Partial<Record<Locale, {
    name?: string;
    shortDescription?: string;
    description?: string;
    slug?: string;
    seoTitle?: string;
    metaDescription?: string;
    focusKeyword?: string;
    seoTags?: string;
  }>>;
  detailSections: ProductDetailSections;
  enabledLocales: Locale[];
  defaultLocale: Locale;
  cartEnabled: boolean;
  contactReadiness: ProductPublishChecklistContactReadiness;
};

const SHIPPING_TERMS = ["shipping", "delivery", "logistics", "freight", "发货", "运输", "配送", "物流"];
const DIGITAL_TERMS = ["download", "access", "delivery", "license", "交付", "下载", "访问", "授权", "获取"];
const SERVICE_TERMS = ["booking", "schedule", "consultation", "process", "预约", "咨询", "服务流程", "交付流程"];

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function hasText(value: unknown) {
  return text(value).length > 0;
}

function numberFromString(value: string) {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : null;
}

function activeBlocker(isActive: boolean): ProductPublishChecklistSeverity {
  return isActive ? "blocker" : "warning";
}

function activeMissingStatus(isActive: boolean): ProductPublishChecklistStatus {
  return isActive ? "failed" : "warning";
}

function item(
  id: string,
  label: string,
  status: ProductPublishChecklistStatus,
  severity: ProductPublishChecklistSeverity,
  details: string,
  suggestion?: string
): ProductPublishChecklistItem {
  return { id, label, status, severity, details, suggestion, targetId: targetIdForChecklistItem(id) };
}

function targetIdForChecklistItem(id: string) {
  if (id.startsWith("basic-category") || id.startsWith("basic-status")) return "basic";
  if (id.startsWith("basic-title") || id.startsWith("basic-slug") || id.startsWith("content-") || id.startsWith("seo-")) return "content";
  if (id.startsWith("media-")) return "images";
  if (id.startsWith("commerce-price") || id.startsWith("commerce-payment")) return "pricing";
  if (id.startsWith("commerce-stock") || id.startsWith("type-physical-inventory")) return "inventory";
  if (id.startsWith("commerce-inquiry") || id.startsWith("landing-") || id.startsWith("type-service")) return "conversion";
  if (id.startsWith("type-digital-public-attachment") || id.startsWith("type-digital-private-delivery")) return "media";
  if (id.startsWith("type-") || id.startsWith("commerce-cart")) return "conversion";
  return "publish-checklist";
}

function lengthStatus(value: string, min: number, max: number) {
  const length = value.trim().length;
  if (!length) return "missing";
  if (length < min) return "short";
  if (length > max) return "long";
  return "ok";
}

function containsAny(value: string, terms: string[]) {
  const lower = value.toLowerCase();
  return terms.some((term) => lower.includes(term.toLowerCase()));
}

function validCtaLink(value: string) {
  const link = value.trim();
  return Boolean(link && (link.startsWith("/") || link.startsWith("http://") || link.startsWith("https://")));
}

function enabledLocaleList(input: ProductPublishChecklistInput) {
  const locales = input.enabledLocales.length ? input.enabledLocales : [input.defaultLocale];
  return Array.from(new Set(locales));
}

function translatedValue(input: ProductPublishChecklistInput, locale: Locale) {
  if (locale === "en") {
    return {
      name: input.title,
      shortDescription: input.shortDescription,
      description: input.description,
      slug: input.slug,
      seoTitle: input.seoTitle,
      metaDescription: input.seoDescription,
      focusKeyword: input.seoFocusKeyword,
      seoTags: input.seoTags
    };
  }

  return {
    name: input.translations[locale]?.name ?? "",
    shortDescription: input.translations[locale]?.shortDescription ?? "",
    description: input.translations[locale]?.description ?? "",
    slug: input.translations[locale]?.slug ?? "",
    seoTitle: input.translations[locale]?.seoTitle ?? "",
    metaDescription: input.translations[locale]?.metaDescription ?? "",
    focusKeyword: input.translations[locale]?.focusKeyword ?? "",
    seoTags: input.translations[locale]?.seoTags ?? ""
  };
}

function buildBasicGroup(input: ProductPublishChecklistInput) {
  const isActive = input.status === "ACTIVE";
  const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  return {
    id: "basic",
    title: "基础信息",
    description: "产品发布前最基本的身份、链接、分类和状态检查。",
    items: [
      hasText(input.title)
        ? item("basic-title", "产品标题", "passed", "blocker", "主语言标题已填写。")
        : item("basic-title", "产品标题", activeMissingStatus(isActive), activeBlocker(isActive), "主语言标题为空。", "请先填写 English 产品标题。"),
      hasText(input.slug)
        ? slugPattern.test(input.slug)
          ? item("basic-slug", "English Slug", "passed", "blocker", "英语 URL slug 格式正常，并会同步到 Product.slug。")
          : item("basic-slug", "English Slug", "warning", "warning", "英语 Slug 已填写，但包含不推荐字符。", "建议只使用小写英文、数字和短横线。")
        : item("basic-slug", "English Slug", activeMissingStatus(isActive), activeBlocker(isActive), "英语产品 URL slug 为空。", "请在 English 产品内容的 SEO 设置中填写 slug。"),
      hasText(input.categoryId)
        ? item("basic-category", "产品分类", "passed", "warning", "已选择产品分类。")
        : item("basic-category", "产品分类", "warning", "warning", "产品未选择分类。", "建议为前台分类页和导航筛选选择一个分类。"),
      input.status === "ARCHIVED"
        ? item("basic-status", "发布状态", "skipped", "info", "当前产品为封存状态，发布检查仅作参考。")
        : input.status === "ACTIVE"
          ? item("basic-status", "发布状态", "passed", "blocker", "当前产品设置为上架。")
          : item("basic-status", "发布状态", "warning", "info", "当前产品仍是草稿。", "草稿可以继续编辑；准备上线时再切换为上架。")
    ]
  };
}

function buildContentGroup(input: ProductPublishChecklistInput) {
  const isActive = input.status === "ACTIVE";
  const locales = enabledLocaleList(input);
  const localeItems = locales.flatMap((locale) => {
    const value = translatedValue(input, locale);
    const labelPrefix = locale === input.defaultLocale ? `${locale} 默认语言` : locale;
    return [
      hasText(value.name)
        ? item(`content-${locale}-title`, `${labelPrefix} 标题`, "passed", "warning", "标题已填写。")
        : item(`content-${locale}-title`, `${labelPrefix} 标题`, locale === input.defaultLocale ? activeMissingStatus(isActive) : "warning", locale === input.defaultLocale ? activeBlocker(isActive) : "warning", "标题为空。", "启用语言建议补齐标题。"),
      hasText(value.description)
        ? item(`content-${locale}-description`, `${labelPrefix} 详情`, "passed", "warning", "详情描述已填写。")
        : item(`content-${locale}-description`, `${labelPrefix} 详情`, locale === input.defaultLocale ? activeMissingStatus(isActive) : "warning", locale === input.defaultLocale ? activeBlocker(isActive) : "warning", "详情描述为空。", "建议补充 Markdown 详情，帮助转化和 SEO 收录。")
    ];
  });

  const disabledLocales = (["zh", "en", "es", "fr", "ru", "ar"] as Locale[]).filter((locale) => !locales.includes(locale));

  return {
    id: "content",
    title: "内容与多语言",
    description: "只检查当前站点启用语言；禁用语言不会阻塞发布。",
    items: [
      hasText(input.shortDescription)
        ? item("content-short-description", "短描述", "passed", "warning", "短描述已填写。")
        : item("content-short-description", "短描述", "warning", "warning", "短描述为空。", "建议补充一段简洁卖点，前台卡片和详情页更完整。"),
      ...localeItems,
      disabledLocales.length
        ? item("content-disabled-locales", "禁用语言", "skipped", "info", `未检查禁用语言：${disabledLocales.join(", ")}。`)
        : item("content-disabled-locales", "启用语言覆盖", "passed", "info", "所有支持语言当前都已启用并纳入检查。")
    ]
  };
}

function buildImageGroup(input: ProductPublishChecklistInput) {
  const isActive = input.status === "ACTIVE";
  const images = input.images;
  const hasAnyImage = Boolean(input.imageUrl || images.length);
  const hasPrimary = Boolean(images.some((image) => image.isPrimary) || input.imageUrl);
  const allAltReady = images.length > 0 && images.every((image) => hasText(image.alt));
  const allMetadataReady = images.length > 0 && images.every((image) =>
    hasText(image.recommendedFileName) && hasText(image.title) && hasText(image.caption) && hasText(image.description)
  );
  const optimizedCount = images.filter((image) => Boolean(image.imageOptimization)).length;

  return {
    id: "media",
    title: "图片与媒体 SEO",
    description: "检查产品主图、ALT、媒体库 SEO 字段和响应式优化图状态。",
    items: [
      hasAnyImage
        ? item("media-any-image", "产品图片", "passed", "blocker", "产品已有图片或图片 URL。")
        : item("media-any-image", "产品图片", activeMissingStatus(isActive), activeBlocker(isActive), input.productId ? "产品还没有图片。" : "新增产品保存前还不能逐张上传图片。", input.productId ? "请上传至少一张产品图。" : "请先保存产品，再进入编辑页上传图片。"),
      hasPrimary
        ? item("media-primary-image", "主图", "passed", "blocker", "已有主图或图片 URL fallback。")
        : item("media-primary-image", "主图", activeMissingStatus(isActive), activeBlocker(isActive), "产品没有主图。", "请上传图片并设置主图；旧数据可 fallback 到第一张图。"),
      images.length
        ? allAltReady
          ? item("media-alt", "图片 ALT", "passed", "warning", "所有产品图片都填写了 ALT。")
          : item("media-alt", "图片 ALT", "warning", "warning", "部分产品图片缺少 ALT。", "建议补齐 Alternative Text，前台缺失时会 fallback 到产品标题。")
        : item("media-alt", "图片 ALT", "skipped", "info", "当前没有已保存图片，暂不检查 ALT。"),
      images.length
        ? allMetadataReady
          ? item("media-seo-fields", "媒体 SEO 字段", "passed", "warning", "图片 Recommended File Name、Title、Caption、Description 已补齐。")
          : item("media-seo-fields", "媒体 SEO 字段", "warning", "warning", "部分图片缺少媒体 SEO 字段。", "建议到产品图片或媒体库补齐推荐文件名、标题、说明等字段。")
        : item("media-seo-fields", "媒体 SEO 字段", "skipped", "info", "当前没有已保存图片，暂不检查媒体 SEO 字段。"),
      images.length
        ? optimizedCount > 0
          ? item("media-optimization", "响应式优化图", optimizedCount === images.length ? "passed" : "warning", optimizedCount === images.length ? "info" : "warning", `${optimizedCount}/${images.length} 张图片已有优化图信息。`, optimizedCount === images.length ? undefined : "建议到媒体库 SEO Audit 生成缺失的 WebP variants。")
          : item("media-optimization", "响应式优化图", "warning", "warning", "产品图片还没有响应式优化图信息。", "建议在媒体库生成优化图，改善前台 LCP。")
        : item("media-optimization", "响应式优化图", "skipped", "info", "当前没有已保存图片，暂不检查优化图。")
    ]
  };
}

function buildSeoGroup(input: ProductPublishChecklistInput) {
  const titleStatus = lengthStatus(input.seoTitle, 20, 70);
  const descriptionStatus = lengthStatus(input.seoDescription, 80, 160);
  const isActive = input.status === "ACTIVE";
  const localeWarnings = enabledLocaleList(input).filter((locale) => locale !== "en").flatMap((locale) => {
    const value = translatedValue(input, locale);
    if (!hasText(value.name)) return [];
    return [
      hasText(value.slug)
        ? value.slug === input.slug
          ? item(`seo-${locale}-slug`, `${locale} 本地化 Slug`, "warning", "warning", "当前仍与 English Slug 相同，兼容可用但尚未真正本地化。", "建议生成或填写当前语言的自然 ASCII Slug。")
          : item(`seo-${locale}-slug`, `${locale} 本地化 Slug`, "passed", "info", "本地化 Slug 已填写。")
        : item(`seo-${locale}-slug`, `${locale} 本地化 Slug`, "warning", "warning", "缺少本地化 Slug，将使用英语兼容值。", "建议生成或填写当前语言的自然 ASCII Slug。"),
      hasText(value.seoTitle)
        ? item(`seo-${locale}-title`, `${locale} SEO Title`, "passed", "info", "SEO Title 已填写。")
        : item(`seo-${locale}-title`, `${locale} SEO Title`, "warning", "warning", "SEO Title 为空，该语言不会进入产品 Sitemap。"),
      hasText(value.metaDescription)
        ? item(`seo-${locale}-description`, `${locale} Meta Description`, "passed", "info", "Meta Description 已填写。")
        : item(`seo-${locale}-description`, `${locale} Meta Description`, "warning", "warning", "Meta Description 为空，该语言不会进入产品 Sitemap。")
    ];
  });

  return {
    id: "seo",
    title: "SEO 基础字段",
    description: "检查 English 主 SEO 与已启用语言的本地化 SEO 完整度。",
    items: [
      titleStatus === "ok"
        ? item("seo-title", "SEO Title", "passed", "warning", "SEO 标题长度较合适。")
        : titleStatus === "missing"
          ? item("seo-title", "SEO Title", "warning", "warning", "SEO 标题为空。", "建议填写 20–70 字符的标题。")
          : item("seo-title", "SEO Title", "warning", "warning", `SEO 标题偏${titleStatus === "short" ? "短" : "长"}。`, "建议控制在 20–70 字符。"),
      descriptionStatus === "ok"
        ? item("seo-description", "Meta Description", "passed", "blocker", "Meta Description 长度较合适。")
        : descriptionStatus === "missing"
          ? item("seo-description", "Meta Description", activeMissingStatus(isActive), activeBlocker(isActive), "Meta Description 为空。", "建议填写 80–160 字符，上架产品尤其需要补齐。")
          : item("seo-description", "Meta Description", "warning", "warning", `Meta Description 偏${descriptionStatus === "short" ? "短" : "长"}。`, "建议控制在 80–160 字符。"),
      hasText(input.seoFocusKeyword)
        ? item("seo-focus-keyword", "Focus Keyword", "passed", "warning", "Focus Keyword 已填写。")
        : item("seo-focus-keyword", "Focus Keyword", "warning", "warning", "Focus Keyword 为空。", "建议填写一个核心关键词，便于后续 SEO 质检。"),
      hasText(input.seoTags)
        ? item("seo-tags", "SEO Tags", "passed", "info", "SEO tags 已填写。")
        : item("seo-tags", "SEO Tags", "warning", "info", "SEO tags 为空。", "可填写若干逗号分隔标签，帮助后台管理和内容规划。"),
      ...localeWarnings
    ]
  };
}

function buildCommerceGroup(input: ProductPublishChecklistInput) {
  const isActive = input.status === "ACTIVE";
  const price = numberFromString(input.basePrice);
  const visibleSections = visibleProductDetailSections(input.detailSections);
  const hasInquiryPath = input.detailSections.inquiry.enabled || input.contactReadiness.hasAnyContactEntry;

  if (!input.cartEnabled) {
    return {
      id: "commerce",
      title: "价格与购买路径",
      description: "购物车关闭时，产品页应走 B2B 询盘路径。",
      items: [
        item("commerce-cart-disabled", "购物车状态", "passed", "info", "购物车已关闭，前台会隐藏价格和 Add to cart。"),
        hasInquiryPath
          ? item("commerce-inquiry-path", "询盘路径", "passed", "blocker", "已启用产品询盘 CTA 或站点联系入口。")
          : item("commerce-inquiry-path", "询盘路径", activeMissingStatus(isActive), activeBlocker(isActive), "购物车关闭，但没有可用询盘路径。", "请启用产品询盘 CTA，或在 Contact 设置中配置至少一种联系入口。"),
        visibleSections.inquiry.enabled
          ? item("commerce-inquiry-cta", "产品询盘 CTA", "passed", "warning", "产品询盘 CTA 已启用。")
          : item("commerce-inquiry-cta", "产品询盘 CTA", "warning", "warning", "产品询盘 CTA 未启用。", "B2B 展示模式建议开启 Request a Quote。")
      ]
    };
  }

  return {
    id: "commerce",
    title: "价格与购买路径",
    description: "购物车开启时，产品页应走 B2C 购买路径。",
    items: [
      item("commerce-cart-enabled", "购物车状态", "passed", "info", "购物车已开启，前台会显示价格、数量和 Add to cart。"),
      price === null || price < 0
        ? item("commerce-price-valid", "基础价格", activeMissingStatus(isActive), activeBlocker(isActive), "产品基础价格无效。", "请填写不小于 0 的有效价格。")
        : price === 0
          ? item("commerce-price-valid", "基础价格", "warning", "warning", "产品价格为 0。", "如果不是免费产品，建议补齐真实价格。")
          : item("commerce-price-valid", "基础价格", "passed", "blocker", "产品价格有效。"),
      input.trackInventory && input.stockQuantity <= 0 && !input.allowBackorder
        ? item("commerce-stock", "库存可售性", activeMissingStatus(isActive), activeBlocker(isActive), "库存为 0 且不允许缺货下单。", "如果要上架销售，请补库存或开启允许缺货下单。")
        : input.trackInventory
          ? item("commerce-stock", "库存可售性", "passed", "blocker", `已启用库存追踪，当前库存 ${input.stockQuantity}。`)
          : item("commerce-stock", "库存可售性", "warning", "info", "库存追踪已关闭。", "服务或数字产品可关闭库存；实体产品建议开启。"),
      item("commerce-payment", "支付配置", "skipped", "info", "支付配置不在产品表单内检查。", "请到 Production Health 或支付设置中确认线上支付能力。")
    ]
  };
}

function buildTypeGroup(input: ProductPublishChecklistInput) {
  const descriptionText = `${input.description}\n${input.shortDescription}`;
  const visibleSections = visibleProductDetailSections(input.detailSections);
  const specsReady = visibleSections.specifications.length > 0;

  if (input.productType === "DIGITAL") {
    const hasAttachment = input.media.some((media) => media.kind === "attachment");
    return {
      id: "type",
      title: "产品类型检查",
      description: "根据当前产品类型给出运营检查，不假设不存在的私有交付字段。",
      items: [
        hasText(input.description)
          ? item("type-digital-description", "数字产品详情", "passed", "warning", "数字产品详情已填写。")
          : item("type-digital-description", "数字产品详情", "warning", "warning", "数字产品详情为空。", "建议说明交付内容、获取方式和适用场景。"),
        containsAny(descriptionText, DIGITAL_TERMS)
          ? item("type-digital-delivery-copy", "交付说明", "passed", "warning", "详情中包含交付/下载/访问相关说明。")
          : item("type-digital-delivery-copy", "交付说明", "warning", "warning", "详情中未明显说明数字产品交付方式。", "建议补充购买后如何获取、授权或访问。"),
        hasAttachment
          ? item("type-digital-public-attachment", "公开附件", "passed", "info", "已关联公开附件。")
          : item("type-digital-public-attachment", "公开附件", "skipped", "info", "未关联公开附件。这里的附件是公开资源，不是付费交付文件。"),
        item("type-digital-private-delivery", "私有数字交付", "skipped", "info", "当前产品表单没有私有数字交付文件字段，无法检查。", "不要把付费交付文件上传到公开附件。")
      ]
    };
  }

  if (input.productType === "SERVICE") {
    return {
      id: "type",
      title: "产品类型检查",
      description: "服务产品重点检查服务说明和联系/预约路径。",
      items: [
        hasText(input.description)
          ? item("type-service-description", "服务详情", "passed", "warning", "服务详情已填写。")
          : item("type-service-description", "服务详情", "warning", "warning", "服务详情为空。", "建议说明服务流程、交付范围、预约方式。"),
        containsAny(descriptionText, SERVICE_TERMS)
          ? item("type-service-process", "服务流程说明", "passed", "warning", "详情中包含服务流程/预约/咨询相关说明。")
          : item("type-service-process", "服务流程说明", "warning", "warning", "详情中未明显说明服务流程。", "建议补充预约、咨询、交付流程。"),
        input.detailSections.inquiry.enabled || input.contactReadiness.hasAnyContactEntry
          ? item("type-service-contact-path", "服务联系入口", "passed", "blocker", "已配置产品询盘 CTA 或站点联系入口。")
          : item("type-service-contact-path", "服务联系入口", "failed", "blocker", "服务产品缺少联系入口。", "请启用询盘 CTA 或配置 Contact 联系方式。")
      ]
    };
  }

  return {
    id: "type",
    title: "产品类型检查",
    description: "实体产品重点检查库存、规格、图片和发货相关说明。",
    items: [
      input.trackInventory
        ? item("type-physical-inventory", "实体产品库存", "passed", "warning", "实体产品已启用库存追踪。")
        : item("type-physical-inventory", "实体产品库存", "warning", "warning", "实体产品未启用库存追踪。", "如果是现货销售，建议开启库存追踪。"),
      specsReady
        ? item("type-physical-specs", "规格参数", "passed", "warning", `已填写 ${visibleSections.specifications.length} 条规格参数。`)
        : item("type-physical-specs", "规格参数", "warning", "warning", "尚未填写规格参数。", "建议补充尺寸、材质、MOQ、包装等信息。"),
      containsAny(descriptionText, SHIPPING_TERMS)
        ? item("type-physical-shipping-copy", "发货/运输说明", "passed", "warning", "详情中包含发货或运输相关说明。")
        : item("type-physical-shipping-copy", "发货/运输说明", "warning", "warning", "详情中未明显说明发货或运输。", "建议补充发货周期、物流或配送说明。")
    ]
  };
}

function buildLandingGroup(input: ProductPublishChecklistInput) {
  const visibleSections = visibleProductDetailSections(input.detailSections ?? defaultProductDetailSections);
  const enabledSectionCount = [
    visibleSections.highlights.length,
    visibleSections.specifications.length,
    visibleSections.applications.length,
    visibleSections.faqs.length
  ].filter((count) => count > 0).length;
  const inquiry = input.detailSections.inquiry;
  const hasContactFallback = input.contactReadiness.hasAnyContactEntry;

  return {
    id: "landing",
    title: "外贸落地页与询盘 CTA",
    description: "检查产品详情增强区块和询盘入口，帮助外贸询盘转化。",
    items: [
      enabledSectionCount >= 2
        ? item("landing-sections", "落地页增强区块", "passed", "warning", `已填写 ${enabledSectionCount} 类增强内容。`)
        : enabledSectionCount === 1
          ? item("landing-sections", "落地页增强区块", "warning", "warning", "仅填写了 1 类增强内容。", "建议至少补充亮点、规格、应用、FAQ 中的两类。")
          : item("landing-sections", "落地页增强区块", "warning", "warning", "尚未填写外贸落地页增强内容。", "建议补充产品亮点、规格、应用场景或 FAQ。"),
      inquiry.enabled
        ? item("landing-inquiry-enabled", "询盘 CTA", "passed", "warning", "产品询盘 CTA 已启用。")
        : item("landing-inquiry-enabled", "询盘 CTA", hasContactFallback ? "warning" : "failed", hasContactFallback ? "warning" : "blocker", hasContactFallback ? "产品询盘 CTA 未启用，但站点有联系入口。" : "产品询盘 CTA 未启用，且站点缺少联系入口。", "建议开启 Request a Quote 或配置 Contact 联系方式。"),
      inquiry.enabled && validCtaLink(inquiry.buttonLink)
        ? item("landing-inquiry-link", "CTA 链接", "passed", "warning", "询盘 CTA 链接格式正常。")
        : inquiry.enabled
          ? item("landing-inquiry-link", "CTA 链接", "warning", "warning", "询盘 CTA 链接为空或格式不安全。", "请使用站内路径（如 /contact-us）或 http/https URL。")
          : item("landing-inquiry-link", "CTA 链接", "skipped", "info", "询盘 CTA 未启用，暂不检查链接。"),
      inquiry.showContactButton || inquiry.showWhatsAppButton || hasContactFallback
        ? item("landing-contact-buttons", "联系按钮", "passed", "info", "已有联系按钮或站点联系入口。")
        : item("landing-contact-buttons", "联系按钮", "warning", "warning", "没有可见联系按钮。", "建议至少保留 Contact Us 入口。")
    ]
  };
}

export function buildProductPublishChecklist(input: ProductPublishChecklistInput): ProductPublishChecklistResult {
  const groups = [
    buildBasicGroup(input),
    buildContentGroup(input),
    buildImageGroup(input),
    buildSeoGroup(input),
    buildCommerceGroup(input),
    buildTypeGroup(input),
    buildLandingGroup(input)
  ];
  const items = groups.flatMap((group) => group.items);
  const blockers = items.filter((entry) => entry.status === "failed" && entry.severity === "blocker").length;
  const warnings = items.filter((entry) => entry.status === "warning" || (entry.status === "failed" && entry.severity !== "blocker")).length;
  const passed = items.filter((entry) => entry.status === "passed").length;
  const skipped = items.filter((entry) => entry.status === "skipped").length;
  const overallStatus: ProductPublishChecklistOverallStatus = blockers > 0 ? "not_ready" : warnings > 0 ? "needs_attention" : "ready";

  return {
    overallStatus,
    label: overallStatus === "ready" ? "可以发布" : overallStatus === "needs_attention" ? "需要注意" : "暂不适合发布",
    summary: { blockers, warnings, passed, skipped },
    groups
  };
}
