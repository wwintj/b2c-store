import Link from "next/link";
import { cn } from "@/lib/utils";
import type { SeoCheckView } from "@/lib/admin/seo-check-workspace";

const views: Array<{ id: SeoCheckView; label: string; href: string }> = [
  { id: "overview", label: "检查概览", href: "/admin/seo/check?view=overview" },
  { id: "site", label: "站点检查", href: "/admin/seo/check?view=site" },
  { id: "live", label: "线上验证", href: "/admin/seo/check?view=live" }
];

export function SeoCheckWorkspaceTabs({ view }: { view: SeoCheckView }) {
  return (
    <nav aria-label="SEO 综合检查工作区" className="flex flex-wrap gap-2 rounded-xl border bg-card p-2">
      {views.map((item) => (
        <Link
          key={item.id}
          href={item.href}
          aria-current={item.id === view ? "page" : undefined}
          className={cn(
            "rounded-md px-4 py-2 text-sm font-medium transition-colors",
            item.id === view
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
