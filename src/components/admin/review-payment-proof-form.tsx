"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { reviewManualPaymentProof } from "@/lib/admin/order-actions";

function ReviewButtons() {
  const { pending } = useFormStatus();

  return (
    <div className="flex flex-wrap gap-3">
      <Button type="submit" name="decision" value="approved" disabled={pending}>
        {pending ? "处理中..." : "审核通过并标记已支付"}
      </Button>
      <Button type="submit" name="decision" value="rejected" variant="destructive" disabled={pending}>
        {pending ? "处理中..." : "拒绝付款凭证"}
      </Button>
    </div>
  );
}

export function ReviewPaymentProofForm({ orderId, returnTo }: { orderId: string; returnTo: string }) {
  return (
    <form
      action={reviewManualPaymentProof}
      className="space-y-3 rounded-md border p-4"
      onSubmit={(event) => {
        const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const decision = submitter?.value;
        const message =
          decision === "approved"
            ? "确认付款已到账并标记为已支付？"
            : "确认拒绝此付款凭证？客户将可以重新提交。";

        if (!window.confirm(message)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={orderId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <label className="block space-y-2">
        <span className="font-medium">管理员审核备注</span>
        <textarea
          name="paymentReviewNote"
          rows={3}
          placeholder="可填写给客户看的审核说明。"
          className="w-full rounded-md border bg-background px-3 py-2"
        />
      </label>
      <ReviewButtons />
    </form>
  );
}
