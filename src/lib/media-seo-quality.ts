export type MediaSeoStatus = "good" | "needs_attention" | "poor";

export type MediaSeoIssueType =
  | "missing-alt"
  | "missing-title"
  | "missing-caption"
  | "missing-description"
  | "bad-file-name"
  | "large-file"
  | "format"
  | "missing-optimized-variants"
  | "incomplete-responsive-variants"
  | "missing-webp-variants"
  | "large-optimized-variant"
  | "original-large-but-optimized";

export type MediaSeoIssueSeverity = "failed" | "warning" | "info";

export type MediaSeoIssue = {
  type: MediaSeoIssueType;
  severity: MediaSeoIssueSeverity;
  label: string;
  detail: string;
};

export type MediaSeoQualityInput = {
  fileName: string;
  displayName?: string;
  recommendedFileName?: string;
  alt?: string;
  title?: string;
  caption?: string;
  description?: string;
  contentType?: string;
  size?: number | null;
  responsive?: ResponsiveImageAuditInput | null;
};

export type MediaSeoQualityResult = {
  overallScore: number;
  overallStatus: MediaSeoStatus;
  accessibilityScore: number;
  contentScore: number;
  technicalScore: number;
  score: number;
  status: MediaSeoStatus;
  issues: MediaSeoIssue[];
  suggestedFileName: string;
  responsive: ResponsiveImageAudit;
};

export type MediaSeoContentAudit = {
  accessibilityScore: number;
  completenessScore: number;
  score: number;
  status: MediaSeoStatus;
  issues: MediaSeoIssue[];
};

export type MediaSeoFileAudit = {
  score: number;
  status: MediaSeoStatus;
  issues: MediaSeoIssue[];
  responsive: ResponsiveImageAudit;
  actualFileName: string;
  suggestedFileName: string;
};

export type ResponsiveImageVariantAudit = {
  width?: number;
  height?: number;
  format?: string;
  mimeType?: string;
  sizeBytes?: number;
  url?: string;
  label?: string;
};

export type ResponsiveImageAuditInput = {
  original?: {
    width?: number;
    height?: number;
    sizeBytes?: number;
    format?: string;
  };
  variants?: ResponsiveImageVariantAudit[];
  expectedWidths?: number[];
};

export type ResponsiveImageAudit = {
  status: "optimized" | "missing" | "incomplete" | "unknown";
  variants: ResponsiveImageVariantAudit[];
  variantCount: number;
  webpVariantCount: number;
  expectedWidths: number[];
  missingWidths: number[];
  largestVariantBytes?: number;
  totalVariantBytes?: number;
  issues: MediaSeoIssue[];
  suggestions: string[];
};

const oneMb = 1024 * 1024;
const twoMb = oneMb * 2;
const recommendedImageTypes = new Set(["image/avif", "image/webp"]);
const acceptableImageTypes = new Set(["image/jpeg", "image/jpg"]);
const noisyNamePatterns = [
  /^img[_-]?\d+/i,
  /^dsc[_-]?\d+/i,
  /^screenshot/i,
  /^screen shot/i,
  /^微信图片/i,
  /^截屏/i,
  /^未命名/i,
  /^untitled/i
];

function readText(value: string | undefined) {
  return value?.trim() ?? "";
}

function addIssue(issues: MediaSeoIssue[], issue: MediaSeoIssue) {
  issues.push(issue);
}

function addUniqueIssue(issues: MediaSeoIssue[], issue: MediaSeoIssue) {
  if (!issues.some((item) => item.type === issue.type && item.label === issue.label)) {
    issues.push(issue);
  }
}

function extensionlessFileName(fileName: string) {
  const clean = fileName.split(/[?#]/, 1)[0].trim();
  const name = clean.split("/").pop() ?? clean;
  return name.replace(/\.[a-z0-9]+$/i, "");
}

function isLowercaseKebabCase(value: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

function hasTooManySpecialChars(value: string) {
  const matches = value.match(/[^a-z0-9\u4e00-\u9fa5-]/gi);
  return (matches?.length ?? 0) >= 3;
}

function looksLikeRandomDigits(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 && digits.length >= Math.max(8, Math.floor(value.length * 0.55));
}

export function isBadFileName(fileName: string) {
  const baseName = extensionlessFileName(fileName);
  if (!baseName || baseName.length < 6) return true;
  if (/\s/.test(baseName)) return true;
  if (noisyNamePatterns.some((pattern) => pattern.test(baseName))) return true;
  if (looksLikeRandomDigits(baseName)) return true;
  if (hasTooManySpecialChars(baseName)) return true;
  if (!isLowercaseKebabCase(baseName) && /^[\w\s._-]+$/.test(baseName)) return true;
  return false;
}

function hasKeywordStuffing(value: string) {
  const words = value.toLowerCase().split(/[\s,，.。;；:：/|_-]+/).filter(Boolean);
  if (words.length < 6) return false;
  const counts = new Map<string, number>();
  for (const word of words) {
    if (word.length < 3) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return Array.from(counts.values()).some((count) => count >= 4);
}

function slugifySuggestion(value: string) {
  const normalized = value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
  return normalized || "descriptive-image-name";
}

function suggestedFileName(input: MediaSeoQualityInput) {
  const extension = (input.fileName.match(/\.([a-z0-9]+)(?:[?#].*)?$/i)?.[1] ?? "webp").toLowerCase();
  const recommendation = readText(input.recommendedFileName);
  const source = (recommendation ? extensionlessFileName(recommendation) : "")
    || readText(input.title)
    || readText(input.alt)
    || readText(input.displayName)
    || extensionlessFileName(input.fileName);
  return `${slugifySuggestion(source)}.${extension}`;
}

function statusFromScore(score: number): MediaSeoStatus {
  if (score >= 80) return "good";
  if (score >= 50) return "needs_attention";
  return "poor";
}

function variantIsWebp(variant: ResponsiveImageVariantAudit) {
  const format = variant.format?.toLowerCase();
  const mimeType = variant.mimeType?.toLowerCase();
  const url = variant.url?.toLowerCase();
  return format === "webp" || mimeType === "image/webp" || Boolean(url?.split("?")[0]?.endsWith(".webp"));
}

function variantSizeThreshold(width?: number) {
  if (!width) return 1024 * 1024;
  if (width <= 320) return 150 * 1024;
  if (width <= 640) return 300 * 1024;
  if (width <= 1024) return 600 * 1024;
  return 1024 * 1024;
}

function auditResponsiveDelivery(input: ResponsiveImageAuditInput | null | undefined): ResponsiveImageAudit {
  const variants = [...(input?.variants ?? [])]
    .filter((variant) => typeof variant.url === "string" || typeof variant.width === "number")
    .sort((left, right) => (left.width ?? Number.MAX_SAFE_INTEGER) - (right.width ?? Number.MAX_SAFE_INTEGER));
  const expectedWidths = [...(input?.expectedWidths ?? [])].sort((left, right) => left - right);
  const variantWidths = new Set(variants.flatMap((variant) => typeof variant.width === "number" ? [variant.width] : []));
  const missingWidths = expectedWidths.filter((width) => !variantWidths.has(width));
  const webpVariantCount = variants.filter(variantIsWebp).length;
  const knownSizes = variants.flatMap((variant) =>
    typeof variant.sizeBytes === "number" && Number.isFinite(variant.sizeBytes) && variant.sizeBytes > 0 ? [variant.sizeBytes] : []
  );
  const largestVariantBytes = knownSizes.length ? Math.max(...knownSizes) : undefined;
  const totalVariantBytes = knownSizes.length ? knownSizes.reduce((sum, value) => sum + value, 0) : undefined;
  const issues: MediaSeoIssue[] = [];
  const suggestions: string[] = [];

  if (!variants.length) {
    addIssue(issues, {
      type: "missing-optimized-variants",
      severity: "warning",
      label: "缺少优化图",
      detail: "未检测到响应式 WebP 优化图。"
    });
    suggestions.push("如果该图片用于前台展示，请重新生成响应式优化图或重新上传。");
    return {
      status: input ? "missing" : "unknown",
      variants,
      variantCount: 0,
      webpVariantCount,
      expectedWidths,
      missingWidths: expectedWidths,
      largestVariantBytes,
      totalVariantBytes,
      issues,
      suggestions
    };
  }

  const needsMultipleVariants = expectedWidths.length >= 2;
  if ((needsMultipleVariants && variants.length < 2) || missingWidths.length > 0) {
    addIssue(issues, {
      type: "incomplete-responsive-variants",
      severity: "warning",
      label: "优化图不完整",
      detail: variants.length < 2
        ? "只检测到 1 个响应式优化图，尺寸覆盖可能不足。"
        : "部分预期响应式尺寸缺失。"
    });
    suggestions.push("建议保持移动端小图和桌面端大图尺寸覆盖。");
  }

  const expectsSmallVariant = expectedWidths.some((width) => width <= 480);
  const expectsLargeVariant = expectedWidths.some((width) => width >= 960);
  const hasSmallVariant = variants.some((variant) => typeof variant.width === "number" && variant.width <= 480);
  const hasLargeVariant = variants.some((variant) => typeof variant.width === "number" && variant.width >= 960);
  if ((expectsSmallVariant && !hasSmallVariant) || (expectsLargeVariant && !hasLargeVariant)) {
    addUniqueIssue(issues, {
      type: "incomplete-responsive-variants",
      severity: "warning",
      label: "尺寸覆盖不足",
      detail: expectsSmallVariant && !hasSmallVariant
        ? "响应式优化图缺少适合移动端的小尺寸。"
        : "响应式优化图缺少适合桌面端的大尺寸。"
    });
  }

  if (webpVariantCount === 0) {
    addIssue(issues, {
      type: "missing-webp-variants",
      severity: "failed",
      label: "缺少 WebP",
      detail: "未检测到 WebP 响应式优化图。"
    });
  } else if (webpVariantCount < variants.length) {
    addIssue(issues, {
      type: "missing-webp-variants",
      severity: "warning",
      label: "部分优化图不是 WebP",
      detail: "部分响应式优化图不是 WebP 格式。"
    });
  }

  const largeVariants = variants.filter((variant) =>
    typeof variant.sizeBytes === "number" && variant.sizeBytes > variantSizeThreshold(variant.width)
  );
  if (largeVariants.length || (typeof largestVariantBytes === "number" && largestVariantBytes > 1.5 * oneMb)) {
    addIssue(issues, {
      type: "large-optimized-variant",
      severity: typeof largestVariantBytes === "number" && largestVariantBytes > 1.5 * oneMb ? "failed" : "warning",
      label: "优化图过大",
      detail: "一个或多个响应式优化图文件大小仍然偏大。"
    });
  }

  return {
    status: issues.some((issue) => issue.type === "missing-optimized-variants")
      ? "missing"
      : issues.some((issue) => issue.type === "incomplete-responsive-variants" || issue.type === "missing-webp-variants")
        ? "incomplete"
        : "optimized",
    variants,
    variantCount: variants.length,
    webpVariantCount,
    expectedWidths,
    missingWidths,
    largestVariantBytes,
    totalVariantBytes,
    issues,
    suggestions
  };
}

export function auditMediaSeoContent(input: Pick<MediaSeoQualityInput, "alt" | "title" | "caption" | "description">): MediaSeoContentAudit {
  const issues: MediaSeoIssue[] = [];
  let accessibilityScore = 100;
  let completenessScore = 100;
  const alt = readText(input.alt);
  const title = readText(input.title);
  const caption = readText(input.caption);
  const description = readText(input.description);

  if (!alt) {
    accessibilityScore = 0;
    addIssue(issues, {
      type: "missing-alt",
      severity: "failed",
      label: "缺少 ALT",
      detail: "图片缺少替代文字，会影响可访问性和图片搜索理解。"
    });
  } else {
    if (alt.length < 6 || alt.length > 140) {
      accessibilityScore -= 25;
      addIssue(issues, {
        type: "missing-alt",
        severity: "warning",
        label: "ALT 长度不理想",
        detail: "ALT 建议简洁描述图片内容，避免过短或过长。"
      });
    }
    if (hasKeywordStuffing(alt)) {
      accessibilityScore -= 20;
      addIssue(issues, {
        type: "missing-alt",
        severity: "warning",
        label: "ALT 可能堆砌关键词",
        detail: "ALT 应自然描述图片，不建议重复堆砌同一关键词。"
      });
    }
  }

  if (!title) {
    completenessScore -= 25;
    addIssue(issues, {
      type: "missing-title",
      severity: "warning",
      label: "缺少标题",
      detail: "图片标题有助于后台管理和搜索语义整理。"
    });
  } else if (title.length > 90) {
    addIssue(issues, {
      type: "missing-title",
      severity: "info",
      label: "标题偏长",
      detail: "标题建议控制在 90 个字符以内。"
    });
  }

  if (!caption) {
    completenessScore -= 15;
    addIssue(issues, {
      type: "missing-caption",
      severity: "warning",
      label: "缺少 Caption",
      detail: "Caption 可在需要时作为图片说明，提升内容上下文。"
    });
  }

  if (!description) {
    completenessScore -= 35;
    addIssue(issues, {
      type: "missing-description",
      severity: "warning",
      label: "缺少描述",
      detail: "图片描述可以补充用途、场景或产品语义。"
    });
  } else if (description.length < 20) {
    completenessScore -= 10;
    addIssue(issues, {
      type: "missing-description",
      severity: "warning",
      label: "描述偏短",
      detail: "描述建议至少补充一句完整说明。"
    });
  } else if (description.length > 500) {
    addIssue(issues, {
      type: "missing-description",
      severity: "info",
      label: "描述偏长",
      detail: "描述建议保持清晰，避免写成完整文章。"
    });
  }

  accessibilityScore = Math.max(0, Math.min(100, accessibilityScore));
  completenessScore = Math.max(0, Math.min(100, completenessScore));
  const score = Math.round(accessibilityScore * 0.67 + completenessScore * 0.33);
  return { accessibilityScore, completenessScore, score, status: statusFromScore(score), issues };
}

export function auditMediaSeoFile(input: MediaSeoQualityInput): MediaSeoFileAudit {
  const issues: MediaSeoIssue[] = [];
  let score = 100;
  const contentType = readText(input.contentType).toLowerCase();
  const responsive = auditResponsiveDelivery(input.responsive);
  const hasOptimizedDelivery = responsive.status === "optimized" && responsive.webpVariantCount >= 2;

  if (isBadFileName(input.fileName)) {
    score -= 20;
    addIssue(issues, {
      type: "bad-file-name",
      severity: "warning",
      label: "真实文件名需要优化",
      detail: "真实文件名不够友好；Recommended File Name 只作为后续重命名建议，不会改变本项判断。"
    });
  }

  for (const issue of responsive.issues) {
    addIssue(issues, issue);
    if (issue.type === "missing-optimized-variants") score -= 15;
    if (issue.type === "incomplete-responsive-variants") score -= 8;
    if (issue.type === "missing-webp-variants") score -= issue.severity === "failed" ? 10 : 8;
    if (issue.type === "large-optimized-variant") score -= issue.severity === "failed" ? 12 : 8;
  }

  if (typeof input.size === "number" && Number.isFinite(input.size) && input.size > oneMb) {
    score -= hasOptimizedDelivery ? (input.size > twoMb ? 5 : 3) : (input.size > twoMb ? 20 : 10);
    const largeOriginalIssue: MediaSeoIssue = hasOptimizedDelivery
      ? {
          type: "original-large-but-optimized",
          severity: "info",
          label: "原图较大但已有优化图",
          detail: "原图较大，但已检测到响应式 WebP 优化图，前台交付可能已经经过优化。"
        }
      : {
          type: "large-file",
          severity: input.size > twoMb ? "failed" : "warning",
          label: input.size > twoMb ? "图片体积过大" : "图片体积偏大",
          detail: input.size > twoMb ? "图片超过 2MB，建议优先压缩或使用响应式优化图。" : "图片超过 1MB，建议压缩到更适合网页加载的大小。"
        };
    addIssue(issues, {
      ...largeOriginalIssue
    });
  }

  if (contentType && !recommendedImageTypes.has(contentType) && !acceptableImageTypes.has(contentType)) {
    score -= hasOptimizedDelivery ? 0 : 5;
    addIssue(issues, {
      type: "format",
      severity: hasOptimizedDelivery ? "info" : contentType.includes("png") || contentType.includes("gif") ? "warning" : "info",
      label: hasOptimizedDelivery ? "原图格式可优化但交付已优化" : "格式可优化",
      detail: hasOptimizedDelivery
        ? "原图不是 WebP，但已有 WebP 响应式优化图用于前台交付。"
        : "WebP / AVIF 更适合网页加载；JPG 可接受，PNG/GIF/BMP/TIFF 建议按用途优化。"
    });
  }

  if (contentType.includes("png") && typeof input.size === "number" && input.size > oneMb && !hasOptimizedDelivery) {
    score -= 5;
    addIssue(issues, {
      type: "format",
      severity: "warning",
      label: "大 PNG 建议优化",
      detail: "大尺寸 PNG 通常可以转为 WebP 或压缩后再使用。"
    });
  }

  const finalScore = Math.max(0, Math.min(100, score));
  return {
    score: finalScore,
    status: statusFromScore(finalScore),
    issues,
    actualFileName: input.fileName,
    suggestedFileName: suggestedFileName(input),
    responsive
  };
}

export function combineMediaSeoAudits(file: MediaSeoFileAudit, content: MediaSeoContentAudit): MediaSeoQualityResult {
  let overallScore = Math.round(
    content.accessibilityScore * 0.4
    + content.completenessScore * 0.2
    + file.score * 0.4
  );
  if (content.issues.some((issue) => issue.type === "missing-alt" && issue.severity === "failed")) {
    overallScore = Math.min(overallScore, 49);
  }
  const overallStatus = statusFromScore(overallScore);
  return {
    overallScore,
    overallStatus,
    accessibilityScore: content.accessibilityScore,
    contentScore: content.completenessScore,
    technicalScore: file.score,
    score: overallScore,
    status: overallStatus,
    issues: [...content.issues, ...file.issues],
    suggestedFileName: file.suggestedFileName,
    responsive: file.responsive
  };
}

export function auditMediaSeoQuality(input: MediaSeoQualityInput): MediaSeoQualityResult {
  return combineMediaSeoAudits(auditMediaSeoFile(input), auditMediaSeoContent(input));
}
