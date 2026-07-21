"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { markOrderPaidManually } from "@/lib/admin/order-actions";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? "处理中..." : "手动标记为已支付"}
    </Button>
  );
}

export function ManualMarkPaidForm({ orderId, returnTo }: { orderId: string; returnTo: string }) {
  return (
    <form
      action={markOrderPaidManually}
      className="space-y-3 rounded-md border border-amber-200 bg-amber-50/50 p-4"
      onSubmit={(event) => {
        if (!window.confirm("确认已收到款项，并将此订单手动标记为已支付？")) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={orderId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <label className="block space-y-2 text-sm">
        <span className="font-medium">手动确认备注</span>
        <textarea
          name="adminNote"
          rows={3}
          placeholder="可填写收款渠道、核对方式或内部备注。此备注只在后台可见。"
          className="w-full rounded-md border bg-background px-3 py-2"
        />
      </label>
      <SubmitButton />
      <p className="text-xs text-amber-700">
        此操作不需要付款凭证，适用于线下收款、扫码支付已到账或人工核对收款。
      </p>
    </form>
  );
}
