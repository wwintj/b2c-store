"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  buildProductPublishChecklist,
  type ProductPublishChecklistItem
} from "@/lib/product-publish-checklist";
import {
  buildProductPublishChecklistInputFromForm,
  type ProductPublishFormInputOptions
} from "@/lib/admin/product-publish-form-input";
import type { ProductSaveIntent, ProductStatusIntent } from "@/lib/admin/product-save-validation";

type ProductPublishFlowGuardProps = ProductPublishFormInputOptions & {
  currentStatus: string;
  publicHref?: string;
  productListHref?: string;
  pending?: boolean;
  disabled?: boolean;
  pendingIntent?: ProductSaveIntent;
  hasUnsavedChanges?: boolean;
  validateBeforePublish?: () => boolean;
  onStatusChange?: (intent: ProductStatusIntent) => void;
  onPublishBlocked?: (result: ReturnType<typeof buildProductPublishChecklist>) => void;
};

function blockerItems(result: ReturnType<typeof buildProductPublishChecklist>) {
  return result.groups
    .flatMap((group) => group.items)
    .filter((item) => item.status === "failed" && item.severity === "blocker");
}

export function ProductPublishFlowGuard(props: ProductPublishFlowGuardProps) {
  const propsRef = useRef(props);
  propsRef.current = props;
  const confirmedForcePublishRef = useRef(false);
  const publishButtonRef = useRef<HTMLButtonElement>(null);
  const statusTriggerRef = useRef<HTMLButtonElement>(null);
  const statusCancelButtonRef = useRef<HTMLButtonElement>(null);
  const [pendingStatusIntent, setPendingStatusIntent] = useState<ProductStatusIntent | null>(null);
  const [dialogState, setDialogState] = useState<{
    blockers: ProductPublishChecklistItem[];
    blockerCount: number;
    warningCount: number;
  } | null>(null);

  const pendingLabel = props.pendingIntent === "publish"
    ? "正在发布…"
    : props.pendingIntent === "unpublish"
      ? "正在下架…"
      : props.pendingIntent === "restore"
        ? "正在恢复…"
        : props.pendingIntent === "archive"
          ? "正在封存…"
          : "正在保存…";
  const buttonLabel = (intent: ProductSaveIntent, label: string) =>
    props.pending && props.pendingIntent === intent ? pendingLabel : label;

  function requestStatusChange(intent: ProductStatusIntent, trigger: HTMLButtonElement) {
    if (props.disabled) return;
    if (props.hasUnsavedChanges || intent === "archive") {
      statusTriggerRef.current = trigger;
      setPendingStatusIntent(intent);
      return;
    }
    props.onStatusChange?.(intent);
  }

  useEffect(() => {
    if (!pendingStatusIntent) return;
    statusCancelButtonRef.current?.focus();

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      const trigger = statusTriggerRef.current;
      setPendingStatusIntent(null);
      window.requestAnimationFrame(() => trigger?.focus());
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [pendingStatusIntent]);

  useEffect(() => {
    const form = document.getElementById("product-form");
    if (!(form instanceof HTMLFormElement)) return;

    const handleSubmit = (event: SubmitEvent) => {
      const currentProps = propsRef.current;
      const submitter = event.submitter;
      const intent = submitter instanceof HTMLButtonElement ? submitter.value : "save";
      if (intent !== "publish") return;

      if (!currentProps.validateBeforePublish?.()) {
        event.preventDefault();
        return;
      }
      if (confirmedForcePublishRef.current) {
        confirmedForcePublishRef.current = false;
        return;
      }

      const input = {
        ...buildProductPublishChecklistInputFromForm(currentProps, new FormData(form)),
        status: "ACTIVE"
      };
      const result = buildProductPublishChecklist(input);
      if (result.summary.blockers <= 0) return;

      event.preventDefault();
      currentProps.onPublishBlocked?.(result);
      setDialogState({
        blockers: blockerItems(result),
        blockerCount: result.summary.blockers,
        warningCount: result.summary.warnings
      });
    };

    form.addEventListener("submit", handleSubmit);
    return () => form.removeEventListener("submit", handleSubmit);
  }, []);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 xl:justify-end" aria-label="产品主要操作">
        {props.currentStatus === "DRAFT" ? (
          <>
            <Button type="submit" form="product-form" name="intent" value="save" disabled={props.disabled} className="shrink-0 whitespace-nowrap">
              {buttonLabel("save", "保存草稿")}
            </Button>
            <Button ref={publishButtonRef} type="submit" form="product-form" name="intent" value="publish" disabled={props.disabled} className="shrink-0 whitespace-nowrap">
              {buttonLabel("publish", "发布产品")}
            </Button>
          </>
        ) : (
          <Button type="submit" form="product-form" name="intent" value="save" disabled={props.disabled} className="shrink-0 whitespace-nowrap">
            {buttonLabel("save", "保存修改")}
          </Button>
        )}

        {props.currentStatus === "ACTIVE" && props.publicHref ? (
          <Button asChild type="button" variant="outline" className="shrink-0 whitespace-nowrap">
            <a href={props.publicHref} target="_blank" rel="noopener noreferrer">查看前台</a>
          </Button>
        ) : null}

        {props.currentStatus === "ACTIVE" ? (
          <Button type="button" disabled={props.disabled} variant="outline" className="shrink-0 whitespace-nowrap" onClick={(event) => requestStatusChange("unpublish", event.currentTarget)}>
            {buttonLabel("unpublish", "下架为草稿")}
          </Button>
        ) : props.currentStatus === "ARCHIVED" ? (
          <Button type="button" disabled={props.disabled} variant="outline" className="shrink-0 whitespace-nowrap" onClick={(event) => requestStatusChange("restore", event.currentTarget)}>
            {buttonLabel("restore", "恢复为草稿")}
          </Button>
        ) : null}

        {props.currentStatus !== "ARCHIVED" ? (
          <Button
            type="button"
            disabled={props.disabled}
            variant="outline"
            className="shrink-0 whitespace-nowrap border-amber-300 text-amber-800 hover:bg-amber-50 hover:text-amber-900"
            onClick={(event) => requestStatusChange("archive", event.currentTarget)}
          >
            {buttonLabel("archive", "封存产品")}
          </Button>
        ) : null}

        <Button asChild variant="outline" className="shrink-0 whitespace-nowrap">
          <Link href={props.productListHref ?? "/admin/products"}>返回产品列表</Link>
        </Button>
      </div>

      {props.currentStatus === "DRAFT" ? (
        <p className="mt-2 text-xs text-muted-foreground">发布后才能查看前台产品页。</p>
      ) : null}

      {dialogState ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="alertdialog" aria-modal="true" aria-labelledby="product-publish-guard-title">
          <div className="w-full max-w-lg rounded-lg border bg-background p-5 shadow-xl">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-red-600">Publish Guard</p>
              <h2 id="product-publish-guard-title" className="mt-1 text-lg font-semibold">这个产品暂不适合上架</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                当前还有 {dialogState.blockerCount} 个阻塞项和 {dialogState.warningCount} 个建议项。建议先处理后再发布。
              </p>
            </div>
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3">
              <p className="text-sm font-medium text-red-900">主要阻塞项</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-800">
                {dialogState.blockers.slice(0, 5).map((item) => <li key={item.id}>{item.label}</li>)}
              </ul>
              {dialogState.blockerCount > 5 ? <p className="mt-2 text-xs text-red-700">另有 {dialogState.blockerCount - 5} 项阻塞项。</p> : null}
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setDialogState(null)}>继续编辑</Button>
              <Button
                type="button"
                onClick={() => {
                  const form = document.getElementById("product-form");
                  if (!(form instanceof HTMLFormElement) || !publishButtonRef.current) return;
                  confirmedForcePublishRef.current = true;
                  setDialogState(null);
                  form.requestSubmit(publishButtonRef.current);
                }}
              >
                确认强制上架
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {pendingStatusIntent ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="product-status-confirm-title"
          aria-describedby="product-status-confirm-description"
        >
          <div className="w-full max-w-md rounded-lg border bg-background p-5 shadow-xl">
            <h2 id="product-status-confirm-title" className="text-lg font-semibold">
              {pendingStatusIntent === "archive"
                ? "确定封存这个产品吗？"
                : pendingStatusIntent === "unpublish"
                  ? "确认下架产品？"
                  : "确认恢复产品？"}
            </h2>
            <p id="product-status-confirm-description" className="mt-2 text-sm text-muted-foreground">
              {props.hasUnsavedChanges
                ? `当前页面还有未保存修改。本次操作只会${pendingStatusIntent === "archive" ? "封存产品" : pendingStatusIntent === "unpublish" ? "下架产品" : "恢复产品"}，不会保存这些编辑内容。`
                : pendingStatusIntent === "archive"
                  ? "封存后产品将不会在前台展示，可以稍后恢复为草稿。"
                  : pendingStatusIntent === "unpublish"
                    ? "下架后产品将转为草稿，不再在前台展示。"
                    : "产品将恢复为草稿，可以继续编辑后重新发布。"}
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                ref={statusCancelButtonRef}
                type="button"
                variant="outline"
                onClick={() => {
                  const trigger = statusTriggerRef.current;
                  setPendingStatusIntent(null);
                  window.requestAnimationFrame(() => trigger?.focus());
                }}
              >
                取消
              </Button>
              <Button
                type="button"
                disabled={props.disabled}
                onClick={() => {
                  const intent = pendingStatusIntent;
                  setPendingStatusIntent(null);
                  props.onStatusChange?.(intent);
                }}
              >
                {pendingStatusIntent === "archive"
                  ? "确认封存"
                  : pendingStatusIntent === "unpublish"
                    ? "确认下架"
                    : "确认恢复"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
