import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { ProductPublishChecklistResult } from "@/lib/product-publish-checklist";

function summaryClassName(status: ProductPublishChecklistResult["overallStatus"]) {
  if (status === "ready") return "border-emerald-200 bg-emerald-50 text-emerald-900";
  if (status === "needs_attention") return "border-amber-200 bg-amber-50 text-amber-900";
  return "border-red-200 bg-red-50 text-red-900";
}

export function ProductPublishCheckSummary({
  result,
  href,
  actionLabel = "查看发布就绪检查"
}: {
  result: ProductPublishChecklistResult;
  href?: string;
  actionLabel?: string;
}) {
  return (
    <div className={`rounded-md border p-3 text-sm ${summaryClassName(result.overallStatus)}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <span className="block text-xs font-medium opacity-80">发布就绪检查</span>
          <strong className="mt-1 block text-base">{result.label}</strong>
          <p className="mt-1 text-xs opacity-85">
            {result.summary.blockers} 个阻塞 / {result.summary.warnings} 个建议
          </p>
        </div>
        {href ? (
          <Button asChild size="sm" variant="outline" className="border-current bg-background/70 text-current hover:bg-background">
            <Link href={href}>{actionLabel}</Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
