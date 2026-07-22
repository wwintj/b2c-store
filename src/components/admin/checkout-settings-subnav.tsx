"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const checkoutTabs = [
  { href: "/admin/checkout-settings", label: "结账概览" },
  { href: "/admin/settings/currency", label: "货币与汇率" },
  { href: "/admin/shipping", label: "配送" },
  { href: "/admin/tax", label: "税费" }
];

export function CheckoutSettingsSubnav() {
  const pathname = usePathname();

  return (
    <nav aria-label="结账与计费设置" className="mb-6 flex flex-wrap gap-2 rounded-md border bg-card p-2 text-sm">
      {checkoutTabs.map((tab) => {
        const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-2 ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
