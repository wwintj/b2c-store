"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { routing, type Locale } from "@/i18n/routing";
import { generateProductLocalizationDraft } from "@/lib/admin/product-ai-localization-actions";
import type { ProductLocalizationDraft } from "@/lib/ai/deepseek-product-localization";
import type {
  ProductAiApplyOptions,
  ProductAiDraftApplicationResult,
  ProductLocalizedContentValue
} from "@/lib/admin/product-ai-draft-apply";
import { prepareProductAiLocalizationDraftApplication } from "@/lib/admin/product-ai-draft-apply";

export type { ProductAiApplyOptions, ProductLocalizedContentValue } from "@/lib/admin/product-ai-draft-apply";

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

function localeValue(values: Record<Locale, ProductLocalizedContentValue>, locale: Locale) {
  return values[locale] ?? {
    name: "", shortDescription: "", description: "", slug: "", seoTitle: "",
    metaDescription: "", focusKeyword: "", seoTags: ""
  };
}

export function pickDefaultProductSourceLocale(values: Record<Locale, ProductLocalizedContentValue>) {
  const firstWithName = routing.locales.find((locale) => localeValue(values, locale).name.trim());
  return firstWithName ?? "en";
}

export function ProductAiLocalizationPanel({
  values,
  productType,
  onApply,
  saveRevision = 0
}: {
  values: Record<Locale, ProductLocalizedContentValue>;
  productType: string;
  onApply: (draft: ProductLocalizationDraft, options: ProductAiApplyOptions) => ProductAiDraftApplicationResult;
  saveRevision?: number;
}) {
  const defaultSourceLocale = useMemo(() => pickDefaultProductSourceLocale(values), [values]);
  const [sourceLocale, setSourceLocale] = useState<Locale>(defaultSourceLocale);
  const [overwriteContent, setOverwriteContent] = useState(false);
  const [overwriteSeo, setOverwriteSeo] = useState(false);
  const [draft, setDraft] = useState<ProductLocalizationDraft | null>(null);
  const [pendingApplyMode, setPendingApplyMode] = useState<ProductAiApplyOptions["mode"] | null>(null);
  const [applicationStatus, setApplicationStatus] = useState<"idle" | "applied" | "saved">("idle");
  const [generationPending, setGenerationPending] = useState(false);
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const handledSaveRevisionRef = useRef(saveRevision);
  const generationLockRef = useRef(false);
  const activeRequestIdRef = useRef<string | null>(null);
  const source = localeValue(values, sourceLocale);

  useEffect(() => {
    setSourceLocale((current) => {
      if (localeValue(values, current).name.trim()) return current;
      return defaultSourceLocale;
    });
  }, [defaultSourceLocale, values]);

  useEffect(() => {
    if (saveRevision > handledSaveRevisionRef.current && applicationStatus === "applied") {
      setApplicationStatus("saved");
      setMessage({ type: "success", text: "AI 已应用字段已随产品修改保存。" });
    }
    handledSaveRevisionRef.current = saveRevision;
  }, [applicationStatus, saveRevision]);

  function showToast(type: "success" | "error", message: string) {
    setToast({ id: Date.now(), type, message });
  }

  async function generate() {
    if (generationLockRef.current) return;
    setMessage(null);

    if (!source.name.trim()) {
      const text = "请先选择或填写有产品标题的源语言。";
      setMessage({ type: "error", text });
      showToast("error", text);
      return;
    }

    const formData = new FormData();
    formData.set("sourceLocale", sourceLocale);
    formData.set("productType", productType);
    formData.set("sourceName", source.name);
    formData.set("sourceShortDescription", source.shortDescription);
    formData.set("sourceDescription", source.description);

    const clientRequestId = crypto.randomUUID();
    formData.set("clientRequestId", clientRequestId);
    const replacesExistingDraft = Boolean(draft);
    generationLockRef.current = true;
    activeRequestIdRef.current = clientRequestId;
    setGenerationPending(true);

    const slowTimer = window.setTimeout(() => {
      if (activeRequestIdRef.current !== clientRequestId) return;
      setMessage({
        type: "info",
        text: `AI 正在生成六语言内容，耗时可能较长，请不要重复点击。请求 ID：${clientRequestId}`
      });
    }, 15_000);
    let visualTimeout: number | undefined;

    try {
      const actionPromise = generateProductLocalizationDraft(formData);
      const outcome = await Promise.race([
        actionPromise.then(
          (result) => ({ type: "result" as const, result }),
          (error: unknown) => ({ type: "transport-error" as const, error })
        ),
        new Promise<{ type: "visual-timeout" }>((resolve) => {
          visualTimeout = window.setTimeout(() => resolve({ type: "visual-timeout" }), 65_000);
        })
      ]);

      if (activeRequestIdRef.current !== clientRequestId) return;
      if (outcome.type === "visual-timeout") {
        activeRequestIdRef.current = null;
        const text = `AI 生成结果尚未返回。请检查请求 ID，或刷新页面后重试。请求 ID：${clientRequestId}`;
        setMessage({ type: "error", text });
        showToast("error", text);
        return;
      }
      if (outcome.type === "transport-error") throw outcome.error;

      const result = outcome.result;
      if (!result.ok) {
        const text = `${result.error} 错误码：${result.code}。请求 ID：${result.requestId}`;
        setMessage({ type: "error", text });
        showToast("error", text);
        return;
      }

      setDraft(result.draft);
      setApplicationStatus("idle");
      const text = replacesExistingDraft
        ? "新的 AI 多语言草稿已生成，尚未应用到产品表单。"
        : "AI 产品多语言草稿已生成，尚未应用到产品表单。";
      setMessage({ type: "success", text });
      showToast("success", text);
    } catch (error) {
      if (process.env.NODE_ENV !== "production") {
        console.error("[product-ai-localization-client] request failed", {
          requestId: clientRequestId,
          errorName: error instanceof Error ? error.name : "UnknownError"
        });
      }
      const text = `AI 生成请求未能正常完成。页面版本或登录状态可能已经变化，请刷新页面后重试。请求 ID：${clientRequestId}`;
      setMessage({ type: "error", text });
      showToast("error", text);
    } finally {
      window.clearTimeout(slowTimer);
      if (visualTimeout !== undefined) window.clearTimeout(visualTimeout);
      if (activeRequestIdRef.current === clientRequestId) activeRequestIdRef.current = null;
      generationLockRef.current = false;
      setGenerationPending(false);
    }
  }

  function applyMessage(mode: ProductAiApplyOptions["mode"]) {
    if (mode === "content") return "AI 产品内容已应用到当前表单，尚未保存。";
    if (mode === "seo") return "AI SEO 设置已应用到当前表单，尚未保存。请检查各语言 Slug 后保存。";
    return "AI 产品内容和 SEO 设置已应用到当前表单，尚未保存。";
  }

  function performApply(mode: ProductAiApplyOptions["mode"]) {
    if (!draft) return;
    const result = onApply(draft, { mode, overwriteContent, overwriteSeo });
    const slugErrors = Object.entries(result.slugErrors);
    if (!result.changed) {
      const text = slugErrors.length
        ? `AI Slug 未应用：${slugErrors.map(([locale, error]) => `${localeLabels[locale as Locale]}：${error}`).join("；")}`
        : "当前表单没有可填充或覆盖的字段。";
      setMessage({ type: slugErrors.length ? "error" : "info", text });
      if (slugErrors.length) showToast("error", text);
      return;
    }

    setApplicationStatus("applied");
    let text = applyMessage(mode);
    if (slugErrors.length) {
      text += ` 以下语言的 Slug 无效，已跳过：${slugErrors.map(([locale, error]) => `${localeLabels[locale as Locale]}：${error}`).join("；")}`;
    }
    setMessage({ type: slugErrors.length ? "error" : "success", text });
    showToast(slugErrors.length ? "error" : "success", text);
  }

  function requestApply(mode: ProductAiApplyOptions["mode"]) {
    if (!draft) return;
    const preview = prepareProductAiLocalizationDraftApplication(values, draft, {
      mode,
      overwriteContent,
      overwriteSeo
    });
    const needsConfirmation = mode === "content"
      ? preview.overwritesContent
      : mode === "seo"
        ? preview.overwritesSeo
        : preview.overwritesContent || preview.overwritesSeo;
    if (needsConfirmation) {
      setPendingApplyMode(mode);
      return;
    }
    performApply(mode);
  }

  const messageClass = message?.type === "error"
    ? "border-red-200 bg-red-50 text-red-800"
    : message?.type === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : "border-blue-200 bg-blue-50 text-blue-800";

  const confirmationCopy = pendingApplyMode === "content"
    ? "本次操作将使用 AI 草稿覆盖已有的产品标题、短描述或详情。是否继续？"
    : pendingApplyMode === "seo"
      ? "本次操作将使用 AI 草稿覆盖已有的 Slug 和 SEO 设置。部分产品 URL 可能发生变化，保存后旧 URL 将建立永久重定向。是否继续？"
      : "本次操作可能覆盖已有产品内容和 SEO 设置。保存前请检查所有语言，是否继续？";

  return (
    <div className="mb-5 space-y-4 rounded-md border bg-muted/20 p-4">
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      <div>
        <h3 className="text-sm font-semibold">AI 生成产品多语言草稿</h3>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          重新生成只会更新下方 AI 草稿预览，不会修改当前产品。只有点击应用按钮后，草稿才会写入表单。
        </p>
      </div>

      <section className="space-y-3 rounded-md border bg-background p-3" aria-labelledby="product-ai-generation-settings">
        <div>
          <h4 id="product-ai-generation-settings" className="text-sm font-semibold">1. 生成设置</h4>
          <p className="mt-1 text-xs text-muted-foreground">每次生成都会调用 AI；已有草稿时，新结果只会替换草稿预览。</p>
        </div>
        <div className="grid gap-3 md:grid-cols-[180px_1fr]">
          <label className="space-y-2 text-sm">
            <span className="font-medium">源语言</span>
            <select
              value={sourceLocale}
              onChange={(event) => setSourceLocale(event.target.value as Locale)}
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              {routing.locales.map((locale) => (
                <option key={locale} value={locale}>{localeLabels[locale]}</option>
              ))}
            </select>
          </label>
          <div className="space-y-2 text-sm">
            <span className="font-medium">当前源内容</span>
            <div className="rounded-md border bg-background px-3 py-2">
              <p className="font-medium">{source.name || "该语言标题为空"}</p>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                {source.shortDescription || source.description || "建议先填写标题和至少一段产品说明，生成效果会更稳定。"}
              </p>
            </div>
          </div>
        </div>
        <Button type="button" onClick={generate} disabled={generationPending}>
          {generationPending ? "生成中……" : draft ? "重新生成产品多语言草稿" : "生成产品多语言草稿"}
        </Button>
        <p className="text-xs leading-5 text-muted-foreground">覆盖选项只影响草稿应用，不影响 AI 生成。生成失败时，当前产品内容和已有草稿不会被修改。</p>
      </section>

      <section className="space-y-3 rounded-md border bg-background p-3" aria-labelledby="product-ai-application-settings">
        <div>
          <h4 id="product-ai-application-settings" className="text-sm font-semibold">2. 应用设置</h4>
          <p className="mt-1 text-xs text-muted-foreground">覆盖选项仅在点击下方应用按钮时生效，不影响 AI 生成或重新生成。</p>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <label className="flex items-start gap-3 rounded-md border bg-muted/15 p-3 text-sm">
            <input className="mt-0.5" type="checkbox" checked={overwriteContent} onChange={(event) => setOverwriteContent(event.target.checked)} />
            <span>
              <span className="block font-medium">允许覆盖已有产品内容</span>
              <span className="mt-1 block text-xs leading-5 text-muted-foreground">仅在应用 AI 产品内容时生效。未勾选时，只填充当前为空的标题、短描述和详情。</span>
            </span>
          </label>
          <label className="flex items-start gap-3 rounded-md border bg-muted/15 p-3 text-sm">
            <input className="mt-0.5" type="checkbox" checked={overwriteSeo} onChange={(event) => setOverwriteSeo(event.target.checked)} />
            <span>
              <span className="block font-medium">允许覆盖已有 SEO 设置</span>
              <span className="mt-1 block text-xs leading-5 text-muted-foreground">仅在应用 AI SEO 设置时生效。未勾选时，只填充当前为空的 Slug 和 SEO 字段。</span>
            </span>
          </label>
        </div>
      </section>

      {draft ? (
        <section className="space-y-3 rounded-md border bg-background p-3" aria-labelledby="product-ai-application-actions">
          <div>
            <h4 id="product-ai-application-actions" className="text-sm font-semibold">3. 应用草稿</h4>
            <p className="mt-1 text-xs leading-5 text-amber-700">修改 Slug 会改变产品前台 URL。保存后旧地址将自动建立 308 永久重定向。</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" disabled={generationPending} onClick={() => requestApply("content")}>应用产品内容</Button>
            <Button type="button" variant="outline" disabled={generationPending} onClick={() => requestApply("seo")}>应用 SEO 设置</Button>
            <Button type="button" variant="outline" disabled={generationPending} onClick={() => requestApply("all")}>全部应用</Button>
          </div>
          <p className="text-xs text-muted-foreground">应用后不会自动保存，请检查后使用顶部固定操作栏保存产品。</p>
        </section>
      ) : null}

      {message ? (
        <div className={`rounded-md border px-3 py-2 text-sm ${messageClass}`} role={message.type === "error" ? "alert" : "status"}>
          {message.text}
        </div>
      ) : null}

      {draft ? (
        <div className="space-y-4 rounded-md border bg-background p-3">
          <h4 className="text-sm font-semibold">4. 草稿预览</h4>
          <div className="grid gap-2 text-sm md:grid-cols-[150px_1fr]">
            <span className="font-medium text-muted-foreground">应用状态</span>
            <span className="text-xs text-muted-foreground">
              {applicationStatus === "applied"
                ? "已应用到表单，尚未保存。"
                : applicationStatus === "saved"
                  ? "已应用并随产品修改保存。"
                  : "尚未应用。可分别应用产品内容或每种语言的 Slug / SEO；图片 ALT 仍只展示建议。"}
            </span>
          </div>

          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[1200px] text-left text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 font-medium">语言</th>
                  <th className="px-3 py-2 font-medium">标题</th>
                  <th className="px-3 py-2 font-medium">Slug</th>
                  <th className="px-3 py-2 font-medium">SEO Title</th>
                  <th className="px-3 py-2 font-medium">Focus Keyword</th>
                  <th className="px-3 py-2 font-medium">Meta Description</th>
                </tr>
              </thead>
              <tbody>
                {draft.translations.map((item) => (
                  <tr key={item.locale} className="border-t align-top">
                    <td className="whitespace-nowrap px-3 py-2">{localeLabels[item.locale]}</td>
                    <td className="px-3 py-2 font-medium">{item.name}</td>
                    <td className="px-3 py-2"><code className="break-all text-xs">{item.slug}</code></td>
                    <td className="px-3 py-2 text-muted-foreground">{item.seoTitle || "—"}</td>
                    <td className="px-3 py-2 text-muted-foreground">{item.focusKeyword || "—"}</td>
                    <td className="px-3 py-2 text-muted-foreground"><span className="line-clamp-3">{item.metaDescription || "—"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-md border p-3">
              <h4 className="text-sm font-semibold">SEO Tags 建议</h4>
              <div className="mt-3 space-y-2 text-xs">
                {draft.translations.map((item) => <p key={item.locale} className="rounded-md bg-muted/30 p-2"><span className="font-medium">{localeLabels[item.locale]}：</span><span className="text-muted-foreground">{item.seoTags.join(", ") || "—"}</span></p>)}
              </div>
            </div>
            <div className="rounded-md border p-3">
              <h4 className="text-sm font-semibold">图片 ALT 建议（仅展示，不自动应用）</h4>
              <div className="mt-3 space-y-2 text-xs">
                {draft.imageAltSuggestions.map((item) => (
                  <p key={item.locale} className="rounded-md bg-muted/30 p-2">
                    <span className="font-medium">{localeLabels[item.locale]}：</span>
                    <span className="text-muted-foreground">{item.alt}</span>
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {pendingApplyMode ? (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4" role="alertdialog" aria-modal="true" aria-labelledby="product-ai-overwrite-title">
          <div className="w-full max-w-lg rounded-xl border bg-card p-6 shadow-xl">
            <h3 id="product-ai-overwrite-title" className="text-lg font-semibold">确认覆盖已有内容？</h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{confirmationCopy}</p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setPendingApplyMode(null)}>取消</Button>
              <Button type="button" onClick={() => {
                const mode = pendingApplyMode;
                setPendingApplyMode(null);
                performApply(mode);
              }}>确认应用</Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
