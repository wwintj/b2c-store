"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { updateMediaSeoMetadata } from "@/lib/admin/media-actions";

type QuickEditValues = {
  alt: string;
  title: string;
  caption: string;
  description: string;
};

function normalizeValues(values: QuickEditValues): QuickEditValues {
  return {
    alt: values.alt.trim(),
    title: values.title.trim(),
    caption: values.caption.trim(),
    description: values.description.trim()
  };
}

function sameValues(left: QuickEditValues, right: QuickEditValues) {
  const normalizedLeft = normalizeValues(left);
  const normalizedRight = normalizeValues(right);
  return normalizedLeft.alt === normalizedRight.alt
    && normalizedLeft.title === normalizedRight.title
    && normalizedLeft.caption === normalizedRight.caption
    && normalizedLeft.description === normalizedRight.description;
}

export function MediaSeoQuickEditCard({
  id,
  productId,
  source,
  initialValues,
  currentFileName,
  suggestedFileName,
  detailHref,
  showFileNameSeo
}: {
  id: string;
  productId: string;
  source: "productImage" | "productMetadata" | "library";
  initialValues: QuickEditValues;
  currentFileName: string;
  suggestedFileName: string;
  detailHref: string;
  showFileNameSeo: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [savedValues, setSavedValues] = useState(initialValues);
  const [values, setValues] = useState(initialValues);
  const [feedback, setFeedback] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const dirty = useMemo(() => !sameValues(values, savedValues), [savedValues, values]);
  const normalizedValues = normalizeValues(values);
  const warnings = [
    normalizedValues.alt.length > 160 ? "ALT 建议控制在 160 字符以内。" : "",
    normalizedValues.title.length > 120 ? "Title 建议控制在 120 字符以内。" : "",
    normalizedValues.description.length > 500 ? "Description 建议控制在 500 字符以内。" : ""
  ].filter(Boolean);

  function updateField(field: keyof QuickEditValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function save() {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", id);
      formData.set("productId", productId);
      formData.set("source", source);
      formData.set("alt", values.alt);
      formData.set("title", values.title);
      formData.set("caption", values.caption);
      formData.set("description", values.description);
      const result = await updateMediaSeoMetadata(formData);
      if (!result.ok) {
        setFeedback({ id: Date.now(), type: "error", message: result.error === "not_found" ? "媒体不存在或已被删除。" : "保存失败，请重试。" });
        return;
      }
      const nextValues = normalizeValues(values);
      setValues(nextValues);
      setSavedValues(nextValues);
      setFeedback({ id: Date.now(), type: "success", message: "SEO 信息已保存，检查结果已刷新。" });
      router.refresh();
    });
  }

  async function copySuggestedFileName() {
    try {
      await navigator.clipboard.writeText(suggestedFileName);
      setFeedback({ id: Date.now(), type: "success", message: "建议文件名已复制。" });
    } catch {
      setFeedback({ id: Date.now(), type: "error", message: "复制失败，请手动复制。" });
    }
  }

  return (
    <section className="space-y-4 rounded-md border bg-background p-3">
      {feedback ? <AdminToast key={feedback.id} type={feedback.type} message={feedback.message} /> : null}
      <div>
        <h3 className="font-semibold">快速编辑 SEO 信息</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          只保存 ALT、Title、Caption、Description，不会修改文件名、URL 或响应式优化图。
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-medium">ALT</span>
          <input
            value={values.alt}
            onChange={(event) => updateField("alt", event.target.value)}
            placeholder="建议 5-160 字符，描述图片内容"
            className="h-10 w-full rounded-md border bg-background px-3"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Title</span>
          <input
            value={values.title}
            onChange={(event) => updateField("title", event.target.value)}
            placeholder="建议不超过 120 字符"
            className="h-10 w-full rounded-md border bg-background px-3"
          />
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <span className="font-medium">Caption</span>
          <textarea
            value={values.caption}
            onChange={(event) => updateField("caption", event.target.value)}
            rows={2}
            className="w-full rounded-md border bg-background px-3 py-2"
          />
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <span className="font-medium">Description</span>
          <textarea
            value={values.description}
            onChange={(event) => updateField("description", event.target.value)}
            rows={3}
            placeholder="建议至少 20 字符，补充图片用途或上下文"
            className="w-full rounded-md border bg-background px-3 py-2"
          />
        </label>
      </div>

      {warnings.length ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
          {warnings.map((warning) => <p key={warning}>{warning}</p>)}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" disabled={!dirty || pending} onClick={save}>
          {pending ? "保存中..." : dirty ? "保存 SEO 信息" : "已是最新"}
        </Button>
        {dirty ? <span className="text-xs text-amber-700">有未保存修改</span> : <span className="text-xs text-muted-foreground">单张图片独立保存</span>}
      </div>

      {showFileNameSeo ? (
        <div className="space-y-2 rounded-md border bg-muted/20 p-3 text-sm">
          <h3 className="font-semibold">File Name SEO</h3>
          <div>
            <p className="text-xs text-muted-foreground">当前文件名</p>
            <p className="mt-1 break-all font-medium">{currentFileName}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">建议文件名</p>
            <code className="mt-1 block break-all rounded bg-background px-2 py-1 text-xs">{suggestedFileName}</code>
          </div>
          <p className="text-xs text-muted-foreground">
            这只是建议文件名。真实文件名会影响图片 URL 和已有引用，请在媒体详情页确认安全后再重命名。
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={copySuggestedFileName}>
              复制建议文件名
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={detailHref}>打开媒体详情页重命名</Link>
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
