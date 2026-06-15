"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { reviewManualPaymentProof } from "@/lib/admin/order-actions";

function ReviewButtons() {
  const { pending } = useFormStatus();

  return (
    <div className="flex flex-wrap gap-3">
      <Button type="submit" name="decision" value="approved" disabled={pending}>
        {pending ? "處理中..." : "審核通過並標記已支付"}
      </Button>
      <Button type="submit" name="decision" value="rejected" variant="destructive" disabled={pending}>
        {pending ? "處理中..." : "拒絕付款憑證"}
      </Button>
    </div>
  );
}

export function ReviewPaymentProofForm({ orderId }: { orderId: string }) {
  return (
    <form
      action={reviewManualPaymentProof}
      className="space-y-3 rounded-md border p-4"
      onSubmit={(event) => {
        const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const decision = submitter?.value;
        const message =
          decision === "approved"
            ? "確認付款已到賬並標記為已支付？"
            : "確認拒絕此付款憑證？客戶將可以重新提交。";

        if (!window.confirm(message)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={orderId} />
      <label className="block space-y-2">
        <span className="font-medium">管理員審核備註</span>
        <textarea
          name="paymentReviewNote"
          rows={3}
          placeholder="可填寫給客戶看的審核說明。"
          className="w-full rounded-md border bg-background px-3 py-2"
        />
      </label>
      <ReviewButtons />
    </form>
  );
}
