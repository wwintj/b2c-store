import { routing, type Locale } from "@/i18n/routing";
import { analyzeBlogSeoQuality, type BlogSeoQualityInput, type BlogSeoQualityStatus } from "@/lib/blog-seo-quality";
import { getBlogMultilingualStatusItems } from "@/lib/blog-multilingual-status";

export type BlogPublishChecklistItemStatus = "passed" | "warning" | "failed" | "skipped";
export type BlogPublishChecklistItemSeverity = "blocker" | "warning" | "info";
export type BlogPublishChecklistOverallStatus = "ready" | "needs_attention" | "not_ready";

export type BlogPublishChecklistItem = {
  id: string;
  label: string;
  status: BlogPublishChecklistItemStatus;
  severity: BlogPublishChecklistItemSeverity;
  details?: string;
  suggestion?: string;
};

export type BlogPublishChecklistGroup = {
  id: string;
  label: string;
  items: BlogPublishChecklistItem[];
};

export type BlogPublishChecklistResult = {
  overallStatus: BlogPublishChecklistOverallStatus;
  groups: BlogPublishChecklistGroup[];
  summary: {
    blockers: number;
    warnings: number;
    passed: number;
    skipped: number;
  };
};

export type BlogPublishChecklistInput = {
  activeLocale: Locale;
  localeValues: Record<Locale, Omit<BlogSeoQualityInput, "locale">>;
  enabledLocales?: Locale[];
  status: string;
  coverImageUrl: string;
  selectedTagNames: string[];
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  saveStatus: "idle" | "saved" | "error";
  indexNow: {
    enabled: boolean;
    keyConfigured: boolean;
  };
};

function item(
  id: string,
  label: string,
  status: BlogPublishChecklistItemStatus,
  severity: BlogPublishChecklistItemSeverity,
  details?: string,
  suggestion?: string
): BlogPublishChecklistItem {
  return { id, label, status, severity, details, suggestion };
}

function statusLabel(status: BlogSeoQualityStatus) {
  if (status === "good") return "Good";
  if (status === "needs_improvement") return "Needs Improvement";
  if (status === "poor") return "Poor";
  return "Missing";
}

export function buildBlogPublishChecklist(input: BlogPublishChecklistInput): BlogPublishChecklistResult {
  const enabledLocales = input.enabledLocales?.length ? input.enabledLocales : [...routing.locales];
  const active = input.localeValues[input.activeLocale];
  const activeQuality = analyzeBlogSeoQuality({ locale: input.activeLocale, ...active });
  const multilingualItems = getBlogMultilingualStatusItems(input.localeValues, enabledLocales);
  const activeMultilingual = multilingualItems.find((entry) => entry.locale === input.activeLocale);
  const activeDisabled = Boolean(activeMultilingual?.disabled);
  const enabledMultilingualItems = multilingualItems.filter((entry) => !entry.disabled);
  const missingLanguages = enabledMultilingualItems.filter((entry) => entry.locale !== input.activeLocale && entry.status === "missing");
  const partialLanguages = enabledMultilingualItems.filter((entry) => entry.locale !== input.activeLocale && entry.status === "partial");
  const needsSeoLanguages = enabledMultilingualItems.filter((entry) => entry.locale !== input.activeLocale && entry.status === "needs_seo");
  const completeLanguages = enabledMultilingualItems.filter((entry) => entry.status === "complete");
  const imageCount = activeQuality.summary.imageCount;
  const missingAltCount = activeQuality.summary.imagesMissingAlt;
  const hasCover = Boolean(input.coverImageUrl.trim());
  const hasTags = input.selectedTagNames.some((name) => name.trim());

  const groups: BlogPublishChecklistGroup[] = [
    {
      id: "save",
      label: "保存状态",
      items: [
        input.saveStatus === "error"
          ? item("save-error", "保存失败，修改仍未保存。", "failed", "blocker", undefined, "请修正错误并重新保存文章。")
          : input.isSaving
            ? item("saving", "正在保存，请等待保存完成。", "warning", "warning")
            : input.hasUnsavedChanges
              ? item("dirty", "当前有未保存修改，发布前请先保存。", "failed", "blocker")
              : input.saveStatus === "saved"
                ? item("saved", "当前内容已保存。", "passed", "info")
                : item("save-idle", "当前没有检测到未保存修改。", "passed", "info", "新文章保存后才会生成前台 URL。")
      ]
    },
    {
      id: "content",
      label: "当前语言内容",
      items: activeDisabled ? [
        item("disabled-content", "当前语言已禁用，内容完整度不会影响发布前检查。", "skipped", "info")
      ] : [
        active.title.trim()
          ? item("title", "当前语言标题完整。", "passed", "info")
          : item("title", "当前语言缺少标题。", "failed", "blocker"),
        active.slug.trim()
          ? item("slug", "当前语言 slug 完整。", "passed", "info")
          : item("slug", "当前语言缺少 slug。", "failed", "blocker"),
        active.content.trim()
          ? item("content", "当前语言正文完整。", "passed", "info")
          : item("content", "当前语言正文为空。", "failed", "blocker"),
        active.excerpt.trim()
          ? item("excerpt", "摘要已填写。", "passed", "info")
          : item("excerpt", "摘要缺失，建议补充。", "warning", "warning"),
        hasCover
          ? item("cover", "封面图存在。", "passed", "info")
          : item("cover", "缺少封面图，建议添加。", "warning", "warning")
      ]
    },
    {
      id: "seo",
      label: "SEO 基础字段",
      items: activeDisabled ? [
        item("disabled-seo", "当前语言已禁用，SEO 字段不会进入前台、sitemap 或 hreflang。", "skipped", "info")
      ] : [
        active.seoTitle.trim()
          ? item("seo-title", "SEO Title 已填写。", "passed", "info")
          : item("seo-title", "SEO Title 缺失，建议补充。", "warning", "warning"),
        active.metaDescription.trim()
          ? item("meta-description", "Meta Description 已填写。", "passed", "info")
          : item("meta-description", "Meta Description 缺失。", "failed", "blocker", undefined, "发布前建议补充搜索结果摘要。"),
        active.focusKeyword.trim()
          ? item("focus-keyword", "Focus Keyword 已填写。", "passed", "info")
          : item("focus-keyword", "Focus Keyword 缺失。", "failed", "blocker", undefined, "发布前建议设置一个核心关键词。"),
        hasTags
          ? item("tags", "Tags 已选择。", "passed", "info")
          : item("tags", "Tags 为空，建议添加。", "warning", "warning"),
        activeQuality.status === "good"
          ? item("seo-quality", `当前语言 SEO Quality 良好（${activeQuality.score}/100）。`, "passed", "info")
          : activeQuality.status === "missing"
            ? item("seo-quality", "当前语言 SEO 信息缺失。", "failed", "blocker")
            : item("seo-quality", `当前语言 SEO 需要优化：${statusLabel(activeQuality.status)}（${activeQuality.score}/100）。`, "warning", "warning")
      ]
    },
    {
      id: "languages",
      label: "多语言完整度",
      items: [
        activeMultilingual?.disabled
          ? item("active-locale", "当前语言已禁用，前台不会显示。", "skipped", "info")
          : activeMultilingual?.status === "missing"
          ? item("active-locale", "当前语言尚未完成，发布前请补齐。", "failed", "blocker")
          : activeMultilingual?.status === "partial"
            ? item("active-locale", "当前语言内容或核心 SEO 尚不完整。", "failed", "blocker")
            : activeMultilingual?.status === "needs_seo"
              ? item("active-locale", "当前语言内容完整，但 SEO 仍建议优化。", "warning", "warning")
              : item("active-locale", "当前语言已完成。", "passed", "info"),
        completeLanguages.length === enabledMultilingualItems.length
          ? item("all-locales", `${completeLanguages.length}/${enabledMultilingualItems.length} 个启用语言完整。`, "passed", "info")
          : item(
              "other-locales",
              `${completeLanguages.length}/${enabledMultilingualItems.length} 个启用语言完整。`,
              missingLanguages.length || partialLanguages.length || needsSeoLanguages.length ? "warning" : "passed",
              missingLanguages.length || partialLanguages.length || needsSeoLanguages.length ? "warning" : "info",
              [
                missingLanguages.length ? `${missingLanguages.length} 个语言仍缺内容` : "",
                partialLanguages.length ? `${partialLanguages.length} 个语言部分完成` : "",
                needsSeoLanguages.length ? `${needsSeoLanguages.length} 个语言需要 SEO 优化` : ""
              ].filter(Boolean).join("；") || undefined
            )
      ]
    },
    {
      id: "images",
      label: "图片 SEO",
      items: [
        hasCover
          ? item("cover-image", "封面图存在。", "passed", "info")
          : item("cover-image", "缺少封面图。", "warning", "warning"),
        hasCover
          ? item("cover-alt", "封面图 ALT metadata 未在 Blog 表单中读取。", "skipped", "info", "如需检查媒体 metadata，请到媒体库 SEO Audit 查看。")
          : item("cover-alt", "没有封面图，跳过封面 ALT 检查。", "skipped", "info"),
        imageCount === 0
          ? item("markdown-alt", "正文没有 Markdown 图片，跳过 ALT 检查。", "skipped", "info")
          : missingAltCount === 0
            ? item("markdown-alt", "正文图片 ALT 完整。", "passed", "info")
            : item("markdown-alt", `正文中有 ${missingAltCount} 张图片缺少 ALT。`, "warning", "warning", undefined, "请使用 ![描述](url) 补充图片替代文本。")
      ]
    },
    {
      id: "indexnow",
      label: "IndexNow 就绪状态",
      items: [
        input.indexNow.enabled && input.indexNow.keyConfigured
          ? item("indexnow-config", "IndexNow 已启用，key 已配置。", "passed", "info")
          : input.indexNow.enabled
            ? item("indexnow-config", "IndexNow key 未配置。", "warning", "warning")
            : item("indexnow-config", "IndexNow 未启用，发布后不会自动通知搜索引擎。", "warning", "warning"),
        input.status === "published"
          ? input.indexNow.enabled && input.indexNow.keyConfigured
            ? item("indexnow-submit", "文章发布保存后会自动提交 URL。", "passed", "info")
            : item("indexnow-submit", "文章是 published 状态，但 IndexNow 当前不会自动提交。", "warning", "warning")
          : item("indexnow-submit", "当前文章不是 published 状态，只有 published 文章保存后才会自动提交。", "skipped", "info")
      ]
    }
  ];

  const allItems = groups.flatMap((group) => group.items);
  const blockers = allItems.filter((entry) => entry.status === "failed" && entry.severity === "blocker").length;
  const warnings = allItems.filter((entry) => entry.status === "warning" || (entry.status === "failed" && entry.severity !== "blocker")).length;
  const passed = allItems.filter((entry) => entry.status === "passed").length;
  const skipped = allItems.filter((entry) => entry.status === "skipped").length;

  return {
    overallStatus: blockers ? "not_ready" : warnings ? "needs_attention" : "ready",
    groups,
    summary: {
      blockers,
      warnings,
      passed,
      skipped
    }
  };
}
