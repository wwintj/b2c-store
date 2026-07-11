import "server-only";

import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import { getSeoSiteDefaults } from "@/lib/seo/metadata";
import { submitUrlsToIndexNow, type IndexNowSubmitResult } from "@/lib/seo/indexnow";
import {
  getSearchEngineSubmissionSettings,
  saveSearchEngineSubmissionSettings
} from "@/lib/seo/search-engine-submission-settings";
import {
  getUrlLifecycleSettings,
  saveUrlLifecycleSettings
} from "@/lib/seo/url-lifecycle-settings";
import {
  isBlockedLifecycleTargetPath,
  normalizeLifecyclePath,
  urlLifecycleStatusCodes,
  type UrlLifecycleAction,
  type UrlLifecycleRule
} from "@/lib/seo/url-lifecycle-types";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

export type BlogLifecycleTranslation = {
  locale: string;
  title: string;
  slug: string;
  content: string;
};

export type BlogSeoLifecycleMode = "redirect" | "gone" | "draft" | "noindex_archived" | "hard_delete";

export type BlogLifecyclePath = {
  locale: Locale;
  slug: string;
  path: string;
};

export type BlogLifecycleApplyResult = {
  rulesChanged: number;
  paths: string[];
  indexNow: IndexNowSubmitResult;
};

const skippedIndexNowResult = (reason: string): IndexNowSubmitResult => ({
  status: "skipped",
  submittedAt: new Date().toISOString(),
  submittedUrls: [],
  submittedCount: 0,
  reason
});

function normalizeTargetPath(value: string) {
  const target = value.trim();
  if (!target || target.startsWith("http://") || target.startsWith("https://") || target.startsWith("//")) {
    return "";
  }
  return normalizeLifecyclePath(target);
}

export function buildLocalizedBlogLifecyclePath(locale: Locale | string, slug: string) {
  const cleanLocale = String(locale).trim();
  const cleanSlug = slug.trim();
  if (!cleanLocale || !cleanSlug) return "";
  return normalizeLifecyclePath(`/${cleanLocale}/blog/${cleanSlug}`);
}

export function validateBlogLifecycleTargetPath(sourcePaths: string[], targetPath: string) {
  const normalizedTarget = normalizeTargetPath(targetPath);
  if (!normalizedTarget || isBlockedLifecycleTargetPath(normalizedTarget)) {
    return { ok: false as const, error: "target_path_invalid" };
  }
  if (sourcePaths.some((path) => normalizeLifecyclePath(path) === normalizedTarget)) {
    return { ok: false as const, error: "source_target_same" };
  }
  return { ok: true as const, targetPath: normalizedTarget };
}

export async function collectBlogLifecyclePaths(translations: BlogLifecycleTranslation[]) {
  const languageSettings = await getSiteLanguageSettings();
  const enabledLocales = new Set(languageSettings.enabledLocales);
  return translations.flatMap((translation) => {
    const locale = translation.locale as Locale;
    if (!enabledLocales.has(locale) || !translation.title.trim() || !translation.content.trim() || !translation.slug.trim()) {
      return [];
    }
    return [{
      locale,
      slug: translation.slug.trim(),
      path: buildLocalizedBlogLifecyclePath(locale, translation.slug)
    }];
  });
}

export async function collectBlogLifecyclePathsForPost(postId: string) {
  const post = await prisma.blogPost.findUnique({
    where: { id: postId },
    select: {
      translations: {
        select: {
          locale: true,
          title: true,
          slug: true,
          content: true
        }
      }
    }
  });
  return post ? collectBlogLifecyclePaths(post.translations) : [];
}

export async function upsertUrlLifecycleRules({
  sourcePaths,
  action,
  targetPath,
  note
}: {
  sourcePaths: string[];
  action: Extract<UrlLifecycleAction, "permanent_redirect" | "gone" | "not_found">;
  targetPath?: string;
  note: string;
}) {
  const settings = await getUrlLifecycleSettings();
  const now = new Date().toISOString();
  let changed = 0;
  const normalizedTarget = action === "permanent_redirect" ? normalizeTargetPath(targetPath || "") : "";
  const rules = [...settings.rules];

  for (const source of sourcePaths) {
    const sourcePath = normalizeLifecyclePath(source);
    if (!sourcePath || (action === "permanent_redirect" && (!normalizedTarget || normalizedTarget === sourcePath))) {
      continue;
    }

    const existingIndex = rules.findIndex((rule) => rule.sourcePath === sourcePath);
    const nextRule: UrlLifecycleRule = {
      id: existingIndex >= 0 ? rules[existingIndex].id : crypto.randomUUID(),
      enabled: true,
      sourcePath,
      action,
      targetPath: action === "permanent_redirect" ? normalizedTarget : "",
      statusCode: urlLifecycleStatusCodes[action],
      note,
      createdAt: existingIndex >= 0 ? rules[existingIndex].createdAt : now,
      updatedAt: now
    };

    if (existingIndex >= 0) {
      rules[existingIndex] = nextRule;
    } else {
      rules.unshift(nextRule);
    }
    changed += 1;
  }

  if (changed) {
    await saveUrlLifecycleSettings({ rules });
  }

  return changed;
}

export async function submitBlogLifecyclePathsToIndexNow(paths: string[]) {
  const uniquePaths = Array.from(new Set(paths.map(normalizeLifecyclePath).filter(Boolean)));
  if (!uniquePaths.length) {
    return skippedIndexNowResult("no_urls");
  }

  const [seoDefaults, searchSettings] = await Promise.all([
    getSeoSiteDefaults(),
    getSearchEngineSubmissionSettings()
  ]);
  const urls = uniquePaths.map((path) => new URL(path, seoDefaults.siteUrl).toString());
  const result = await submitUrlsToIndexNow({ urls, settings: searchSettings, siteUrl: seoDefaults.siteUrl });

  if (result.status === "submitted" || result.status === "failed") {
    await saveSearchEngineSubmissionSettings({
      ...searchSettings,
      indexNow: {
        ...searchSettings.indexNow,
        lastSubmittedAt: result.submittedAt,
        lastSubmission: {
          submittedAt: result.submittedAt,
          urls: result.submittedUrls,
          success: result.status === "submitted",
          status: result.httpStatus ?? 0,
          message: result.message || result.error || (result.status === "submitted" ? "IndexNow accepted the URLs." : "IndexNow submission failed.")
        }
      }
    }).catch(() => undefined);
  }

  return result;
}

export async function applyBlogSeoLifecycle({
  sourcePaths,
  mode,
  targetPath,
  note
}: {
  sourcePaths: string[];
  mode: BlogSeoLifecycleMode;
  targetPath?: string;
  note: string;
}): Promise<BlogLifecycleApplyResult> {
  const normalizedSourcePaths = Array.from(new Set(sourcePaths.map(normalizeLifecyclePath).filter(Boolean)));
  let rulesChanged = 0;
  if (mode === "redirect") {
    rulesChanged = await upsertUrlLifecycleRules({
      sourcePaths: normalizedSourcePaths,
      action: "permanent_redirect",
      targetPath,
      note
    });
  } else if (mode === "gone") {
    rulesChanged = await upsertUrlLifecycleRules({
      sourcePaths: normalizedSourcePaths,
      action: "gone",
      note
    });
  }

  const indexNowPaths = mode === "redirect" && targetPath
    ? [...normalizedSourcePaths, normalizeTargetPath(targetPath)]
    : normalizedSourcePaths;
  const indexNow = await submitBlogLifecyclePathsToIndexNow(indexNowPaths);

  return {
    rulesChanged,
    paths: normalizedSourcePaths,
    indexNow
  };
}

export function summarizeBlogSeoLifecycleStatus({
  status,
  paths,
  rules
}: {
  status: string;
  paths: string[];
  rules: UrlLifecycleRule[];
}) {
  if (status === "draft") return "草稿 / 未发布";
  if (status === "archived") return "回收站 / 未索引";
  if (status === "noindex_archived") return "Noindex 归档";

  const activeRules = paths.flatMap((path) => {
    const normalizedPath = normalizeLifecyclePath(path);
    return rules.filter((rule) => rule.enabled && rule.sourcePath === normalizedPath);
  });

  if (activeRules.some((rule) => rule.action === "permanent_redirect")) return "已设置 301 重定向";
  if (activeRules.some((rule) => rule.action === "gone")) return "已设置 410 Gone";
  if (activeRules.some((rule) => rule.action === "not_found")) return "已设置 404 Not Found";
  if (status === "published") return "正常索引";
  return "未发布";
}
