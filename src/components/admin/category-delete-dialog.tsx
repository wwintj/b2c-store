"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { deleteCategory } from "@/lib/admin/catalog-actions";
import { Button } from "@/components/ui/button";

function ConfirmDeleteButton() {
  const { pending } = useFormStatus();
  return <Button type="submit" variant="destructive" disabled={pending}>{pending ? "删除中..." : "确认删除"}</Button>;
}

export function CategoryDeleteDialog({
  categoryId,
  categoryName,
  productCount,
  returnTo
}: {
  categoryId: string;
  categoryName: string;
  productCount: number;
  returnTo: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <>
      <Button type="button" variant="destructive" onClick={() => setOpen(true)}>删除分类</Button>
      {open ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
          <section role="alertdialog" aria-modal="true" aria-labelledby="category-delete-title" aria-describedby="category-delete-description" className="w-full max-w-lg rounded-xl border bg-background p-5 shadow-2xl">
            <h2 id="category-delete-title" className="text-lg font-semibold">确定删除分类“{categoryName}”吗？</h2>
            <div id="category-delete-description" className="mt-3 space-y-2 text-sm leading-6 text-muted-foreground">
              <p>删除后无法恢复。</p>
              {productCount > 0 ? <p>该分类当前关联 {productCount} 个产品。删除分类不会删除产品，但这些产品会变为未分类。</p> : <p>该分类当前没有关联产品。</p>}
              <p>如果分类页已被搜索引擎收录，删除后原分类 URL 可能无法访问。</p>
            </div>
            <form action={deleteCategory} className="mt-5 flex justify-end gap-3">
              <input type="hidden" name="id" value={categoryId} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>取消</Button>
              <ConfirmDeleteButton />
            </form>
          </section>
        </div>
      ) : null}
    </>
  );
}
