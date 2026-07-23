"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin/content/legal", label: "政策页面", match: "/admin/content/policies" },
  { href: "/admin/content/legal/cookie-consent", label: "Cookie Consent", match: "/admin/content/legal/cookie-consent" }
];

export function LegalComplianceSubnav() {
  const pathname = usePathname();

  return (
    <nav aria-label="法律与合规" className="flex flex-wrap gap-2 rounded-lg border bg-card p-2">
      {items.map((item) => {
        const active = item.href.endsWith("cookie-consent")
          ? pathname === item.href || pathname.startsWith(`${item.href}/`)
          : pathname === item.href || pathname.startsWith(`${item.match}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
