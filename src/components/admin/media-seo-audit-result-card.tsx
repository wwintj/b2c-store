"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function MediaSeoAuditResultCard({
  summary,
  details
}: {
  summary: ReactNode;
  details: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <article className="overflow-hidden rounded-md border bg-card">
      <div className="p-4">
        {summary}
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setOpen((current) => !current)}>
            {open ? "收起" : "展开处理"}
          </Button>
        </div>
      </div>
      {open ? (
        <div className="border-t bg-muted/10 p-4">
          {details}
        </div>
      ) : null}
    </article>
  );
}
