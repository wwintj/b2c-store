import Link from "next/link";
import { cn } from "@/lib/utils";

export type SeoSubnavItem = "overview" | "check" | "settings" | "search" | "url";

const items: Array<{ id: SeoSubnavItem; href: string; label: string }> = [
  { id: "overview", href: "/admin/seo", label: "SEO 概览" },
  { id: "check", href: "/admin/seo/check", label: "SEO 综合检查" },
  { id: "settings", href: "/admin/seo/settings", label: "站点 SEO 设置" },
  { id: "search", href: "/admin/seo/search-engines", label: "搜索引擎" },
  { id: "url", href: "/admin/seo/url-lifecycle", label: "URL 管理" }
];

export function SeoSubnav({ active }: { active: SeoSubnavItem }) {
  return (
    <nav aria-label="SEO 管理导航" className="flex flex-wrap gap-2 rounded-xl border bg-card p-2">
      {items.map((item) => (
        <Link
          key={item.id}
          href={item.href}
          aria-current={item.id === active ? "page" : undefined}
          className={cn(
            "rounded-md px-3 py-2 text-sm font-medium transition-colors",
            item.id === active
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
