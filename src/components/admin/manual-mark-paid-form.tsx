"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { markOrderPaidManually } from "@/lib/admin/order-actions";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? "處理中..." : "手動標記為已支付"}
    </Button>
  );
}

export function ManualMarkPaidForm({ orderId }: { orderId: string }) {
  return (
    <form
      action={markOrderPaidManually}
      className="space-y-3 rounded-md border border-amber-200 bg-amber-50/50 p-4"
      onSubmit={(event) => {
        if (!window.confirm("確認已收到款項，並將此訂單手動標記為已支付？")) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={orderId} />
      <label className="block space-y-2 text-sm">
        <span className="font-medium">手動確認備註</span>
        <textarea
          name="adminNote"
          rows={3}
          placeholder="可填寫收款渠道、核對方式或內部備註。此備註只在後台可見。"
          className="w-full rounded-md border bg-background px-3 py-2"
        />
      </label>
      <SubmitButton />
      <p className="text-xs text-amber-700">
        此操作不需要付款憑證，適用於線下收款、掃碼支付已到賬或人工核對收款。
      </p>
    </form>
  );
}
