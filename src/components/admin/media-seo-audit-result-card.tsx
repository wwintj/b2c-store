"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function MediaSeoAuditResultCard({
  summary,
  actions,
  details
}: {
  summary: ReactNode;
  actions?: ReactNode;
  details: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <article className="overflow-hidden rounded-md border bg-card">
      <div className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            {summary}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 lg:justify-end">
            {actions}
            <Button type="button" size="sm" variant="outline" onClick={() => setOpen((current) => !current)}>
              {open ? "收起" : "展开"}
            </Button>
          </div>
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
