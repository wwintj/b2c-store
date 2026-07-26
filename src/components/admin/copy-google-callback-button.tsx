"use client";

import { Copy } from "lucide-react";
import { useState } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";

export function CopyGoogleCallbackButton({ callbackUri }: { callbackUri: string }) {
  const [feedback, setFeedback] = useState<{
    id: number;
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function copyCallbackUri() {
    try {
      await navigator.clipboard.writeText(callbackUri);
      setFeedback({ id: Date.now(), type: "success", message: "Google 回调地址已复制。" });
    } catch {
      setFeedback({ id: Date.now(), type: "error", message: "复制失败，请手动复制回调地址。" });
    }
  }

  return (
    <>
      {feedback ? <AdminToast key={feedback.id} type={feedback.type} message={feedback.message} /> : null}
      <Button type="button" variant="outline" size="sm" onClick={copyCallbackUri}>
        <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
        复制回调地址
      </Button>
    </>
  );
}
