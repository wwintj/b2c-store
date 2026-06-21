"use client";

import { useState, useTransition } from "react";
import { setEmailSubscriberStatus } from "@/lib/admin/email-subscription-actions";

export function EmailSubscriberStatusButton({ id, status }: { id: string; status: "confirmed" | "unsubscribed" }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  return <div><button type="button" disabled={pending} className="rounded-md border px-3 py-1.5 text-xs hover:bg-muted disabled:opacity-50" onClick={() => startTransition(async () => { const data = new FormData(); data.set("id", id); data.set("status", status); try { const result = await setEmailSubscriberStatus(data); setMessage(result.ok ? "操作成功" : "操作失败"); } catch { setMessage("操作失败"); } })}>{pending ? "处理中…" : status === "confirmed" ? "恢复订阅" : "标记退订"}</button>{message ? <p className={`mt-1 text-xs ${message === "操作成功" ? "text-green-600" : "text-red-600"}`}>{message}</p> : null}</div>;
}
