"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { unlockLoginLock } from "@/lib/admin/security-actions";

export function UnlockLoginLockButton({ id }: { id: string }) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null
  );

  return (
    <>
      {feedback ? <AdminToast type={feedback.type} message={feedback.message} /> : null}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={() => {
          if (!confirm("確定要解除這筆鎖定嗎？")) {
            return;
          }

          startTransition(async () => {
            const result = await unlockLoginLock(id);
            setFeedback({
              type: result.ok ? "success" : "error",
              message: result.message
            });
          });
        }}
      >
        {isPending ? "解除中..." : "解除鎖定"}
      </Button>
    </>
  );
}
