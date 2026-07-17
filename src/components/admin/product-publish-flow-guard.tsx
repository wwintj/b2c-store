"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  buildProductPublishChecklist,
  type ProductPublishChecklistItem
} from "@/lib/product-publish-checklist";
import {
  buildInitialProductPublishChecklistInput,
  buildProductPublishChecklistInputFromForm,
  type ProductPublishFormInputOptions
} from "@/lib/admin/product-publish-form-input";

type ProductPublishFlowGuardProps = ProductPublishFormInputOptions & {
  currentStatus: string;
  publicHref?: string;
};

function statusSelect(form: HTMLFormElement) {
  const field = form.elements.namedItem("status");
  return field instanceof HTMLSelectElement ? field : null;
}

function blockerItems(result: ReturnType<typeof buildProductPublishChecklist>) {
  return result.groups
    .flatMap((group) => group.items)
    .filter((item) => item.status === "failed" && item.severity === "blocker");
}

function submitFormWithStatus(status?: "ACTIVE" | "DRAFT") {
  const form = document.getElementById("product-form");
  if (!(form instanceof HTMLFormElement)) return;

  if (status) {
    const select = statusSelect(form);
    if (select) {
      select.value = status;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  form.requestSubmit();
}

export function ProductPublishFlowGuard(props: ProductPublishFlowGuardProps) {
  const confirmedForcePublishRef = useRef(false);
  const [dialogState, setDialogState] = useState<{
    blockers: ProductPublishChecklistItem[];
    blockerCount: number;
    warningCount: number;
  } | null>(null);

  const publishIntentResult = useMemo(
    () => {
      const input = buildInitialProductPublishChecklistInput(props);
      return buildProductPublishChecklist({ ...input, status: "ACTIVE" });
    },
    [props]
  );
  const hasSoftWarnings =
    props.currentStatus !== "ARCHIVED" &&
    publishIntentResult.summary.blockers === 0 &&
    publishIntentResult.summary.warnings > 0;
  const saveLabel = props.currentStatus === "DRAFT" ? "保存草稿" : "保存修改";

  useEffect(() => {
    const form = document.getElementById("product-form");
    if (!(form instanceof HTMLFormElement)) return;

    const handleSubmit = (event: SubmitEvent) => {
      if (confirmedForcePublishRef.current) {
        confirmedForcePublishRef.current = false;
        return;
      }

      const input = buildProductPublishChecklistInputFromForm(props, new FormData(form));
      if (input.status !== "ACTIVE") return;

      const result = buildProductPublishChecklist(input);
      if (result.summary.blockers <= 0) return;

      event.preventDefault();
      setDialogState({
        blockers: blockerItems(result),
        blockerCount: result.summary.blockers,
        warningCount: result.summary.warnings
      });
    };

    form.addEventListener("submit", handleSubmit);
    return () => form.removeEventListener("submit", handleSubmit);
  }, [props]);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap" aria-label="产品主要操作">
        {props.currentStatus === "DRAFT" ? (
          <>
            <Button type="button" className="shrink-0 whitespace-nowrap" onClick={() => submitFormWithStatus("DRAFT")}>
              保存草稿
            </Button>
            <Button type="button" variant="default" className="shrink-0 whitespace-nowrap" onClick={() => submitFormWithStatus("ACTIVE")}>
              发布产品
            </Button>
          </>
        ) : (
          <Button type="submit" form="product-form" className="shrink-0 whitespace-nowrap">
            {saveLabel}
          </Button>
        )}
        {props.currentStatus === "ACTIVE" && props.publicHref ? (
          <Button asChild type="button" variant="outline" className="shrink-0 whitespace-nowrap">
            <Link href={props.publicHref} target="_blank" rel="noopener noreferrer">
              查看前台
            </Link>
          </Button>
        ) : props.currentStatus === "DRAFT" ? (
          <Button type="button" variant="outline" className="shrink-0 whitespace-nowrap" disabled>
            发布后可查看前台
          </Button>
        ) : (
          <Button type="button" variant="outline" className="shrink-0 whitespace-nowrap" disabled>
            封存产品不建议预览
          </Button>
        )}
        {props.currentStatus === "ACTIVE" ? (
          <Button type="button" variant="outline" className="shrink-0 whitespace-nowrap" onClick={() => submitFormWithStatus("DRAFT")}>
            下架为草稿
          </Button>
        ) : props.currentStatus === "ARCHIVED" ? (
          <Button type="button" variant="outline" className="shrink-0 whitespace-nowrap" onClick={() => submitFormWithStatus("DRAFT")}>
            恢复为草稿
          </Button>
        ) : null}
      </div>

      {hasSoftWarnings ? (
        <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          这个产品可以上架，但还有 {publishIntentResult.summary.warnings} 个建议项。建议后续完善 SEO、图片 ALT、多语言内容等。
        </p>
      ) : null}

      {dialogState ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="alertdialog" aria-modal="true" aria-labelledby="product-publish-guard-title">
          <div className="w-full max-w-lg rounded-lg border bg-background p-5 shadow-xl">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-red-600">Publish Guard</p>
              <h2 id="product-publish-guard-title" className="mt-1 text-lg font-semibold">
                这个产品暂不适合上架
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                当前还有 {dialogState.blockerCount} 个阻塞项和 {dialogState.warningCount} 个建议项。建议先处理后再发布。
              </p>
            </div>
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3">
              <p className="text-sm font-medium text-red-900">主要阻塞项</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-800">
                {dialogState.blockers.slice(0, 5).map((item) => (
                  <li key={item.id}>{item.label}</li>
                ))}
              </ul>
              {dialogState.blockerCount > 5 ? (
                <p className="mt-2 text-xs text-red-700">另有 {dialogState.blockerCount - 5} 项阻塞项。</p>
              ) : null}
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setDialogState(null)}>
                继续编辑
              </Button>
              <Button
                type="button"
                onClick={() => {
                  const form = document.getElementById("product-form");
                  if (!(form instanceof HTMLFormElement)) return;
                  confirmedForcePublishRef.current = true;
                  setDialogState(null);
                  form.requestSubmit();
                }}
              >
                确认强制上架
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
