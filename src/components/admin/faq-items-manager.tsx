"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  bulkUpdateFaqItems,
  deleteFaqItemById
} from "@/lib/admin/faq-actions";

type FaqRow = {
  id: string;
  question: string;
  categoryName: string;
  isPublished: boolean;
  completeCount: number;
  completeness: "complete" | "partial" | "legacy" | "empty";
  sortOrder: number;
  updatedAt: string;
};

type DialogState =
  | { kind: "delete"; ids: string[]; label: string }
  | { kind: "bulk-delete"; ids: string[]; label: string }
  | null;

const completenessLabels = {
  complete: "六语言完整",
  partial: "部分语言",
  legacy: "仅 legacy",
  empty: "无可用内容"
} as const;

export function FaqItemsManager({ rows }: { rows: FaqRow[] }) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string }>();
  const [pending, startTransition] = useTransition();
  const allSelected = rows.length > 0 && rows.every((row) => selectedIds.includes(row.id));

  function toggleAll(checked: boolean) {
    setSelectedIds(checked ? rows.map((row) => row.id) : []);
  }

  function toggleOne(id: string, checked: boolean) {
    setSelectedIds((current) => checked
      ? Array.from(new Set([...current, id]))
      : current.filter((value) => value !== id));
  }

  function runBulk(operation: "publish" | "draft" | "delete", ids = selectedIds) {
    if (!ids.length) {
      setFeedback({ type: "error", message: "请先选择 FAQ。" });
      return;
    }
    if (operation === "delete") {
      setDialog({
        kind: ids.length === 1 ? "delete" : "bulk-delete",
        ids,
        label: ids.length === 1 ? "这条 FAQ" : `${ids.length} 条 FAQ`
      });
      return;
    }
    startTransition(async () => {
      const result = await bulkUpdateFaqItems(ids, operation);
      setFeedback({ type: result.ok ? "success" : "error", message: result.message });
      if (result.ok) {
        setSelectedIds([]);
        router.refresh();
      }
    });
  }

  function confirmDelete() {
    if (!dialog) return;
    const ids = dialog.ids;
    startTransition(async () => {
      const result = ids.length === 1
        ? await deleteFaqItemById(ids[0])
        : await bulkUpdateFaqItems(ids, "delete");
      setFeedback({ type: result.ok ? "success" : "error", message: result.message });
      if (result.ok) {
        setSelectedIds([]);
        setDialog(null);
        router.refresh();
      }
    });
  }

  return (
    <>
      <AdminToast type={feedback?.type} message={feedback?.message} />
      <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
        <span className="mr-2 text-sm text-muted-foreground">已选择 {selectedIds.length} 条</span>
        <Button type="button" size="sm" variant="outline" disabled={pending || !selectedIds.length} onClick={() => runBulk("publish")}>
          批量发布
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={pending || !selectedIds.length} onClick={() => runBulk("draft")}>
          转为草稿
        </Button>
        <Button type="button" size="sm" variant="destructive" disabled={pending || !selectedIds.length} onClick={() => runBulk("delete")}>
          批量删除
        </Button>
        {pending ? <span className="text-sm text-muted-foreground">处理中…</span> : null}
      </div>

      {rows.length ? (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[1040px] text-left text-sm">
            <thead className="bg-muted/40">
              <tr>
                <th className="w-12 px-3 py-3">
                  <input
                    type="checkbox"
                    aria-label="全选当前页 FAQ"
                    checked={allSelected}
                    onChange={(event) => toggleAll(event.target.checked)}
                    className="h-4 w-4"
                  />
                </th>
                <th className="px-3 py-3">问题</th>
                <th className="px-3 py-3">分类</th>
                <th className="px-3 py-3">状态</th>
                <th className="px-3 py-3">翻译</th>
                <th className="px-3 py-3">排序</th>
                <th className="px-3 py-3">更新时间</th>
                <th className="px-3 py-3">操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t align-top">
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label={`选择 ${row.question}`}
                      checked={selectedIds.includes(row.id)}
                      onChange={(event) => toggleOne(row.id, event.target.checked)}
                      className="h-4 w-4"
                    />
                  </td>
                  <td className="max-w-md px-3 py-3 font-medium">
                    <span className="line-clamp-2">{row.question}</span>
                  </td>
                  <td className="px-3 py-3">{row.categoryName}</td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
                      row.isPublished
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                        : "bg-muted text-muted-foreground"
                    }`}>
                      {row.isPublished ? "已发布" : "草稿"}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span className="font-medium">{row.completeCount}/6</span>
                    <span className="ml-2 text-xs text-muted-foreground">{completenessLabels[row.completeness]}</span>
                  </td>
                  <td className="px-3 py-3">{row.sortOrder}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{row.updatedAt}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-nowrap items-center gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/admin/faqs/${row.id}`}>编辑</Link>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() => runBulk("delete", [row.id])}
                      >
                        删除
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          暂无符合条件的 FAQ。
        </div>
      )}

      {dialog ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !pending) setDialog(null);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="faq-delete-title"
            aria-describedby="faq-delete-description"
            className="w-full max-w-md rounded-xl border bg-background p-5 shadow-2xl"
          >
            <h2 id="faq-delete-title" className="text-lg font-semibold">确认删除{dialog.label}？</h2>
            <p id="faq-delete-description" className="mt-3 text-sm leading-6 text-muted-foreground">
              删除后无法恢复，对应的六语言翻译也会一并删除。
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <Button type="button" variant="outline" disabled={pending} onClick={() => setDialog(null)}>取消</Button>
              <Button type="button" variant="destructive" disabled={pending} onClick={confirmDelete}>
                {pending ? "删除中…" : "确认删除"}
              </Button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
