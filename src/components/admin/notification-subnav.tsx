"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const notificationTabs = [
  { href: "/admin/notifications", label: "通知概览" },
  { href: "/admin/notifications/telegram", label: "Telegram 通知" },
  { href: "/admin/notifications/smtp", label: "SMTP 通知" },
  { href: "/admin/notifications/gmail", label: "Gmail API 通知" },
  { href: "/admin/notifications/events", label: "通知事件设置" },
  { href: "/admin/notifications/leads", label: "客户沟通通知规则" }
];

export function NotificationSubnav() {
  const pathname = usePathname();

  return (
    <nav aria-label="通知管理导航" className="mb-6 flex flex-wrap gap-2 rounded-md border bg-card p-2 text-sm">
      {notificationTabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-2 transition ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
