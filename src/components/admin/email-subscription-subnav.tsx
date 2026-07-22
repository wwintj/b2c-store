import Link from "next/link";

export type EmailSubscriptionView = "overview" | "subscribers" | "settings";

const items: Array<{ view: EmailSubscriptionView; label: string }> = [
  { view: "overview", label: "订阅概览" },
  { view: "subscribers", label: "订阅者管理" },
  { view: "settings", label: "订阅设置" }
];

export function EmailSubscriptionSubnav({ currentView }: { currentView: EmailSubscriptionView }) {
  return (
    <nav aria-label="邮件订阅工作区" className="flex flex-wrap gap-2 rounded-lg border bg-card p-2">
      {items.map((item) => (
        <Link
          key={item.view}
          href={`/admin/marketing/email-subscription?view=${item.view}`}
          aria-current={currentView === item.view ? "page" : undefined}
          className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${currentView === item.view ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
