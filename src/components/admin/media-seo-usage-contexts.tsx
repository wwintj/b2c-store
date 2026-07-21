"use client";

import { useState } from "react";
import { LocalizedMediaSeoEditor } from "@/components/admin/localized-media-seo-editor";
import type { Locale } from "@/i18n/routing";
import type { MediaSeoUsageContext } from "@/lib/admin/media-seo-audit";
import { mediaSeoSourceLabel, mediaSeoStatusLabel } from "@/lib/admin/media-seo-audit-ui";

export function MediaSeoUsageContexts({
  contexts,
  enabledLocales,
  defaultLocale,
  suggestedFileName,
  returnContext
}: {
  contexts: MediaSeoUsageContext[];
  enabledLocales: Locale[];
  defaultLocale: Locale;
  suggestedFileName: string;
  returnContext: string;
}) {
  const [activeKey, setActiveKey] = useState(contexts[0]?.key ?? "");
  const active = contexts.find((context) => context.key === activeKey) ?? contexts[0];
  if (!active) return null;

  return (
    <section className="space-y-4">
      <div>
        <h3 className="font-semibold">使用场景</h3>
        <p className="mt-1 text-xs text-muted-foreground">同一文件的每个商品和来源分别保存内容 SEO，不会互相覆盖。</p>
      </div>
      {contexts.length > 1 ? (
        <div role="tablist" aria-label="图片使用场景" className="flex max-w-full gap-2 overflow-x-auto pb-1">
          {contexts.map((context) => (
            <button
              key={context.key}
              type="button"
              role="tab"
              aria-selected={context.key === active.key}
              onClick={() => setActiveKey(context.key)}
              className={`shrink-0 rounded-md border px-3 py-2 text-left text-sm ${context.key === active.key ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted"}`}
            >
              <span className="block font-medium">{context.productTitle || "独立媒体"}</span>
              <span className="block text-xs opacity-80">{mediaSeoSourceLabel(context.source)}</span>
            </button>
          ))}
        </div>
      ) : null}
      <div className="grid gap-2 rounded-md border bg-muted/20 p-3 text-xs sm:grid-cols-4">
        <p><span className="font-medium">来源：</span>{mediaSeoSourceLabel(active.source)}</p>
        <p><span className="font-medium">商品：</span>{active.productTitle || "无"}</p>
        <p><span className="font-medium">当前语言：</span>{active.locale}</p>
        <p><span className="font-medium">内容状态：</span>{mediaSeoStatusLabel(active.audit.status)} · {active.audit.score}</p>
        {active.usesLegacyFallback ? <p className="text-blue-700 sm:col-span-4">当前语言存在空字段，前台可能继续使用旧版全局 fallback。</p> : null}
      </div>
      <LocalizedMediaSeoEditor
        key={active.key}
        id={active.id}
        productId={active.productId}
        source={active.source}
        initialLocalizedSeo={active.localizedSeo}
        legacyValues={active.legacyValues}
        recommendedFileName={active.recommendedFileName || suggestedFileName}
        enabledLocales={enabledLocales}
        defaultLocale={defaultLocale}
        compact
        returnContext={returnContext}
      />
    </section>
  );
}
