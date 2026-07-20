import type { Locale } from "@/i18n/routing";
import type { MediaLocalizedSeo } from "@/lib/media-localized-seo";
import {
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
  localizedSeo?: MediaLocalizedSeo;
  libraryLocalizedSeo?: MediaLocalizedSeo;
  libraryMediaId?: string;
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
  isDeleted: boolean;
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
  currency: string;
  enabledCurrencies: string[];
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
  if (id.startsWith("basic-category") || id.startsWith("basic-status") || id.startsWith("basic-product-type") || id.startsWith("basic-deleted")) return "basic";
  if (id.startsWith("basic-title") || id.startsWith("basic-slug") || id.startsWith("content-")) return "content";
  if (id.startsWith("media-")) return "images";
  if (id.startsWith("commerce-price") || id.startsWith("commerce-currency") || id.startsWith("commerce-payment")) return "pricing";
  if (id.startsWith("commerce-stock") || id.startsWith("type-physical-inventory")) return "inventory";
  if (id.startsWith("commerce-inquiry") || id.startsWith("landing-") || id.startsWith("type-service")) return "conversion";
  if (id.startsWith("type-digital-public-attachment") || id.startsWith("type-digital-private-delivery")) return "media";
  if (id.startsWith("type-") || id.startsWith("commerce-cart")) return "conversion";
  return "publish-checklist";
}

function containsAny(value: string, terms: string[]) {
  const lower = value.toLowerCase();
  return terms.some((term) => lower.includes(term.toLowerCase()));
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
  const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const defaultContent = translatedValue(input, input.defaultLocale);
  const productTypeValid = ["PHYSICAL", "DIGITAL", "SERVICE"].includes(input.productType);

  return {
    id: "basic",
    title: "基础信息",
    description: "检查默认语言、公开链接、产品类型和当前状态。",
    items: [
      hasText(defaultContent.name)
        ? item("basic-title", "默认语言产品标题", "passed", "blocker", `${input.defaultLocale} 标题已填写。`)
        : item("basic-title", "默认语言产品标题", "failed", "blocker", `${input.defaultLocale} 标题为空。`, "请先填写默认语言产品标题。"),
      hasText(defaultContent.slug)
        ? slugPattern.test(defaultContent.slug)
          ? item("basic-slug", "默认语言 Slug", "passed", "blocker", `${input.defaultLocale} URL Slug 格式正常。`)
          : item("basic-slug", "默认语言 Slug", "failed", "blocker", `${input.defaultLocale} Slug 格式不合法。`, "请只使用小写英文、数字和短横线。")
        : item("basic-slug", "默认语言 Slug", "failed", "blocker", `${input.defaultLocale} 产品 URL Slug 为空。`, "请在默认语言产品内容中填写 Slug。"),
      productTypeValid
        ? item("basic-product-type", "产品类型", "passed", "blocker", `产品类型为 ${input.productType}。`)
        : item("basic-product-type", "产品类型", "failed", "blocker", "产品类型无效。", "请选择实体、数字或服务产品。"),
      input.isDeleted
        ? item("basic-deleted", "删除状态", "failed", "blocker", "该产品已进入已删除产品列表。", "请先恢复产品，再评估是否发布。")
        : item("basic-deleted", "删除状态", "passed", "blocker", "产品未被删除。"),
      hasText(input.categoryId)
        ? item("basic-category", "产品分类", "passed", "warning", "已选择产品分类。")
        : item("basic-category", "产品分类", "warning", "warning", "产品未选择分类。", "建议为前台分类页和导航筛选选择一个分类。"),
      input.status === "ARCHIVED"
        ? item("basic-status", "发布状态", "skipped", "info", "当前产品为封存状态，发布就绪检查仅作参考。")
        : input.status === "ACTIVE"
          ? item("basic-status", "发布状态", "passed", "blocker", "当前产品设置为上架。")
          : item("basic-status", "发布状态", "skipped", "info", "当前产品仍是草稿；就绪结论按准备发布时的业务条件计算。")
    ]
  };
}

function buildContentGroup(input: ProductPublishChecklistInput) {
  const locales = enabledLocaleList(input);
  const localeItems = locales.flatMap((locale) => {
    const value = translatedValue(input, locale);
    const labelPrefix = locale === input.defaultLocale ? `${locale} 默认语言` : locale;
    return [
      ...(locale === input.defaultLocale ? [] : [
        hasText(value.name)
          ? item(`content-${locale}-title`, `${labelPrefix} 标题`, "passed", "warning", "标题已填写。")
          : item(`content-${locale}-title`, `${labelPrefix} 标题`, "warning", "warning", "标题为空。", "启用语言建议补齐标题。")
      ]),
      hasText(value.description)
        ? item(`content-${locale}-description`, `${labelPrefix} 详情`, "passed", "warning", "详情描述已填写。")
        : item(`content-${locale}-description`, `${labelPrefix} 详情`, locale === input.defaultLocale ? "failed" : "warning", locale === input.defaultLocale ? "blocker" : "warning", "详情描述为空。", locale === input.defaultLocale ? "默认语言至少需要基本产品详情。" : "建议补充该启用语言的产品详情。")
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
  const images = input.images;
  const hasAnyImage = Boolean(input.imageUrl || images.length);
  const hasPrimary = Boolean(images.some((image) => image.isPrimary) || input.imageUrl);
  const allAltReady = images.length > 0 && images.every((image) => hasText(image.alt));
  const imageUrls = [input.imageUrl, ...images.map((image) => image.url ?? "")].filter(Boolean);
  const urlsValid = imageUrls.every((value) => value.startsWith("/") || value.startsWith("https://") || value.startsWith("http://"));

  return {
    id: "media",
    title: "图片与媒体",
    description: "只检查发布所需图片、主图 fallback 和 URL；媒体 SEO 质量交给 SEO Audit。",
    items: [
      hasAnyImage
        ? item("media-any-image", "产品图片", "passed", "blocker", "产品已有图片或图片 URL。")
        : item("media-any-image", "产品图片", "failed", "blocker", input.productId ? "产品还没有图片。" : "新增产品保存前还不能逐张上传图片。", input.productId ? "请上传至少一张产品图。" : "请先保存产品，再进入编辑页上传图片。"),
      hasPrimary
        ? item("media-primary-image", "主图", "passed", "blocker", "已有主图或图片 URL fallback。")
        : images.length > 0
          ? item("media-primary-image", "主图或 fallback", "passed", "blocker", "未显式设置主图，前台会可靠 fallback 到排序第一张图片。")
          : item("media-primary-image", "主图或 fallback", "failed", "blocker", "产品没有可用主图或 fallback。", "请上传至少一张产品图片。"),
      imageUrls.length && urlsValid
        ? item("media-image-url", "图片 URL", "passed", "blocker", "产品图片 URL 格式可用。")
        : imageUrls.length
          ? item("media-image-url", "图片 URL", "failed", "blocker", "存在格式不安全或无法构造的图片 URL。", "请重新选择或上传对应产品图片。")
          : item("media-image-url", "图片 URL", "skipped", "info", "没有图片，暂不检查 URL。"),
      images.length
        ? allAltReady
          ? item("media-alt", "图片 ALT", "passed", "warning", "所有产品图片都填写了 ALT。")
          : item("media-alt", "图片 ALT", "warning", "warning", "部分产品图片缺少 ALT。", "建议补齐 Alternative Text，前台缺失时会 fallback 到产品标题。")
        : item("media-alt", "图片 ALT", "skipped", "info", "当前没有已保存图片，暂不检查 ALT。")
    ]
  };
}

function buildCommerceGroup(input: ProductPublishChecklistInput) {
  const price = numberFromString(input.basePrice);
  const visibleSections = visibleProductDetailSections(input.detailSections);
  const hasInquiryPath = input.detailSections.inquiry.enabled || input.contactReadiness.hasAnyContactEntry;
  const currencyValid = Boolean(input.currency && input.enabledCurrencies.includes(input.currency));

  if (!input.cartEnabled) {
    return {
      id: "commerce",
      title: "价格与购买路径",
      description: "购物车关闭时，产品页应走 B2B 询盘路径。",
      items: [
        item("commerce-cart-disabled", "购物车状态", "passed", "info", "购物车已关闭，前台会隐藏价格和 Add to cart。"),
        hasInquiryPath
          ? item("commerce-inquiry-path", "询盘路径", "passed", "blocker", "已启用产品询盘 CTA 或站点联系入口。")
          : item("commerce-inquiry-path", "询盘路径", "failed", "blocker", "购物车关闭，但没有可用询盘路径。", "请启用产品询盘 CTA，或在 Contact 设置中配置至少一种联系入口。"),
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
        ? item("commerce-price-valid", "基础价格", "failed", "blocker", "产品基础价格无效。", "请填写不小于 0 的有效价格。")
        : price === 0
          ? item("commerce-price-valid", "基础价格", "warning", "warning", "产品价格为 0。", "如果不是免费产品，建议补齐真实价格。")
          : item("commerce-price-valid", "基础价格", "passed", "blocker", "产品价格有效。"),
      currencyValid
        ? item("commerce-currency", "结算币种", "passed", "blocker", `${input.currency} 是当前启用币种。`)
        : item("commerce-currency", "结算币种", "failed", "blocker", "录入币种为空或未启用。", "请在价格设置中选择当前站点启用的币种。"),
      input.stockQuantity < 0
        ? item("commerce-stock", "库存可售性", "failed", "blocker", "库存不能为负数。", "请将库存调整为 0 或正整数。")
        : input.trackInventory && input.stockQuantity <= 0 && !input.allowBackorder && !hasInquiryPath
          ? item("commerce-stock", "库存可售性", "failed", "blocker", "库存为 0、不允许缺货下单，且没有替代询盘入口。", "请补库存、开启缺货下单，或提供询盘入口。")
          : input.trackInventory && input.stockQuantity <= 0 && !input.allowBackorder
            ? item("commerce-stock", "库存可售性", "warning", "warning", "当前无法直接购买，但仍有询盘或联系入口。", "建议补库存或开启缺货下单。")
          : input.trackInventory
            ? item("commerce-stock", "库存可售性", "passed", "blocker", `已启用库存追踪，当前库存 ${input.stockQuantity}。`)
            : item("commerce-stock", "库存可售性", "warning", "info", "库存追踪已关闭。", "服务或数字产品可关闭库存；实体产品建议开启。"),
      item("commerce-payment", "支付配置", "skipped", "info", "支付配置不在产品表单内检查。", "请到 Production Health 或支付设置中确认线上支付能力。")
    ]
  };
}

function buildTypeGroup(input: ProductPublishChecklistInput) {
  const defaultContent = translatedValue(input, input.defaultLocale);
  const descriptionText = `${defaultContent.description}\n${defaultContent.shortDescription}`;
  const visibleSections = visibleProductDetailSections(input.detailSections);
  const specsReady = visibleSections.specifications.length > 0;

  if (input.productType === "DIGITAL") {
    const hasAttachment = input.media.some((media) => media.kind === "attachment");
    return {
      id: "type",
      title: "产品类型检查",
      description: "根据当前产品类型给出运营检查，不假设不存在的私有交付字段。",
      items: [
        hasText(defaultContent.description)
          ? item("type-digital-description", "数字产品详情", "passed", "warning", "数字产品详情已填写。")
          : item("type-digital-description", "数字产品详情", "warning", "warning", "数字产品详情为空。", "建议说明交付内容、获取方式和适用场景。"),
        containsAny(descriptionText, DIGITAL_TERMS)
          ? item("type-digital-delivery-copy", "交付说明", "passed", "warning", "详情中包含交付/下载/访问相关说明。")
          : item("type-digital-delivery-copy", "交付说明", "warning", "warning", "详情中未明显说明数字产品交付方式。", "建议补充购买后如何获取、授权或访问。"),
        hasAttachment
          ? item("type-digital-public-attachment", "公开附件", "skipped", "info", "已关联公开附件，但它不计作私有数字交付文件。")
          : item("type-digital-public-attachment", "公开附件", "skipped", "info", "未关联公开附件。这里的附件是公开资源，不是付费交付文件。"),
        item("type-digital-private-delivery", "私有数字交付", "skipped", "info", "当前产品表单没有可验证的私有交付文件字段，不能把公开附件计作交付文件。", "发布数字产品前请通过现有订单交付流程确认私有文件已准备。")
      ]
    };
  }

  if (input.productType === "SERVICE") {
    return {
      id: "type",
      title: "产品类型检查",
      description: "服务产品重点检查服务说明和联系/预约路径。",
      items: [
        hasText(defaultContent.description)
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

export function buildProductPublishChecklist(input: ProductPublishChecklistInput): ProductPublishChecklistResult {
  const groups = [
    buildBasicGroup(input),
    buildContentGroup(input),
    buildImageGroup(input),
    buildCommerceGroup(input),
    buildTypeGroup(input)
  ];
  const items = groups.flatMap((group) => group.items);
  const blockers = items.filter((entry) => entry.status === "failed" && entry.severity === "blocker").length;
  const warnings = items.filter((entry) => entry.status === "warning" || (entry.status === "failed" && entry.severity !== "blocker")).length;
  const passed = items.filter((entry) => entry.status === "passed").length;
  const skipped = items.filter((entry) => entry.status === "skipped").length;
  const overallStatus: ProductPublishChecklistOverallStatus = blockers > 0 ? "not_ready" : warnings > 0 ? "needs_attention" : "ready";

  return {
    overallStatus,
    label: overallStatus === "ready" ? "可以发布" : overallStatus === "needs_attention" ? "可以发布，仍有建议" : "暂不能发布",
    summary: { blockers, warnings, passed, skipped },
    groups
  };
}
