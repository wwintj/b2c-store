"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function MediaSeoAuditResultCard({
  summary,
  actions,
  details,
  itemKey,
  defaultOpen = false
}: {
  summary: ReactNode;
  actions?: ReactNode;
  details: ReactNode;
  itemKey: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  function toggle() {
    setOpen((current) => {
      const next = !current;
      const url = new URL(window.location.href);
      if (next) url.searchParams.set("open", itemKey);
      else if (url.searchParams.get("open") === itemKey) url.searchParams.delete("open");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
      return next;
    });
  }

  return (
    <article className="overflow-hidden rounded-md border bg-card">
      <div className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            {summary}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 lg:justify-end">
            {actions}
            <Button type="button" size="sm" variant="outline" onClick={toggle}>
              {open ? "收起修复" : "展开修复"}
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
