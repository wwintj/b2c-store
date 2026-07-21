"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { deleteAdminOrder } from "@/lib/admin/order-actions";

function ConfirmTrashButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="destructive" disabled={pending}>
      {pending ? "正在移入回收站..." : "确认移入回收站"}
    </Button>
  );
}

export function OrderTrashButton({ orderId, returnTo }: { orderId: string; returnTo: string }) {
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
      <Button type="button" variant="destructive" onClick={() => setOpen(true)}>移入回收站</Button>
      {open ? (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="order-trash-title"
            aria-describedby="order-trash-description"
            className="w-full max-w-md rounded-xl border bg-background p-5 shadow-2xl"
          >
            <h2 id="order-trash-title" className="text-lg font-semibold">移入回收站？</h2>
            <div id="order-trash-description" className="mt-3 space-y-2 text-sm leading-6 text-muted-foreground">
              <p>订单将从正常订单列表隐藏，但不会被永久删除。</p>
              <p>你可以稍后从回收站恢复该订单。</p>
            </div>
            <form action={deleteAdminOrder} className="mt-5 flex flex-wrap justify-end gap-3">
              <input type="hidden" name="id" value={orderId} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>取消</Button>
              <ConfirmTrashButton />
            </form>
          </section>
        </div>
      ) : null}
    </>
  );
}
