"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/admin/security", label: "安全概览" },
  { href: "/admin/security/login-attempts", label: "登录活动" },
  { href: "/admin/security/locks", label: "锁定管理" },
  { href: "/admin/change-password", label: "我的密码" }
];

export function SystemSecuritySubnav() {
  const pathname = usePathname();

  return (
    <nav aria-label="安全中心导航" className="flex flex-wrap gap-2 rounded-lg border bg-card p-2">
      {links.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={active
              ? "rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
              : "rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
