import Link from "next/link";
import { AdminSidebarScroll } from "@/components/admin-sidebar-scroll";
import { LogoutButton } from "@/components/admin/logout-button";
import { getAdminMenuCounts, type AdminMenuCounts } from "@/lib/admin/admin-menu-counts";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getSiteSettings } from "@/lib/settings/site-settings";

type AdminNavItem = {
  href: string;
  label: string;
  badge?: keyof AdminMenuCounts;
  children?: Array<{
    href: string;
    label: string;
  }>;
};

type AdminNavSection = {
  label: string;
  items: AdminNavItem[];
};

const adminNav: AdminNavSection[] = [
  {
    label: "總覽",
    items: [
      { href: "/admin", label: "儀表盤" },
      { href: "/admin/seo/check", label: "SEO 檢查" }
    ]
  },
  {
    label: "商品管理",
    items: [
      {
        href: "/admin/products",
        label: "產品",
        children: [
          { href: "/admin/products", label: "全部產品" },
          { href: "/admin/products/new", label: "新增產品" },
          { href: "/admin/categories", label: "分類" }
        ]
      },
      { href: "/admin/reviews", label: "商品評價", badge: "reviews" }
    ]
  },
  {
    label: "訂單管理",
    items: [
      { href: "/admin/orders", label: "全部訂單", badge: "orders" }
    ]
  },
  {
    label: "客戶管理",
    items: [
      { href: "/admin/users", label: "用戶列表" },
      { href: "/admin/contact", label: "聯絡我們 / 工單", badge: "contactMessages" }
    ]
  },
  {
    label: "內容管理",
    items: [
      { href: "/admin/faqs", label: "FAQ 管理" },
      { href: "/admin/blog", label: "部落格管理" },
      { href: "/admin/media", label: "媒體" },
      { href: "/admin/about", label: "關於我們" }
    ]
  },
  {
    label: "營銷與 SEO",
    items: [
      { href: "/admin/seo", label: "SEO 設置" },
      { href: "/admin/coupons", label: "優惠碼管理" },
      { href: "/admin/settings", label: "首頁選單設定" }
    ]
  },
  {
    label: "系統設定",
    items: [
      { href: "/admin/cart-settings", label: "購物車設定" },
      { href: "/admin/shipping", label: "配送設置" },
      { href: "/admin/tax", label: "稅費設置" },
      {
        href: "/admin/payments",
        label: "支付設置",
        children: [
          { href: "/admin/payments/stripe", label: "Stripe" },
          { href: "/admin/payments/paypal", label: "PayPal" },
          { href: "/admin/payments/alipay", label: "支付寶" },
          { href: "/admin/payments/wechat-pay", label: "微信支付" }
        ]
      },
      {
        href: "/admin/notifications",
        label: "通知管理",
        children: [
          { href: "/admin/notifications/telegram", label: "Telegram 通知" },
          { href: "/admin/notifications/smtp", label: "SMTP 通知" },
          { href: "/admin/notifications/gmail", label: "Gmail API 通知" },
          { href: "/admin/notifications/events", label: "通知事件設置" }
        ]
      },
      { href: "/admin/security/login-attempts", label: "登入安全" },
      { href: "/admin/change-password", label: "修改密碼" },
      { href: "/admin/audit-logs", label: "操作日志" }
    ]
  }
];

function AdminMenuBadge({ count }: { count: number }) {
  if (count <= 0) {
    return null;
  }

  return (
    <span className="ml-2 inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}

function adminMenuBadgeCount(
  badge: string | undefined,
  counts: AdminMenuCounts
) {
  if (!badge) {
    return 0;
  }

  return counts[badge as keyof AdminMenuCounts] ?? 0;
}

export async function AdminShell({
  title,
  description,
  children,
  callbackUrl = "/admin"
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
  callbackUrl?: string;
}) {
  const session = await requireSuperAdmin(callbackUrl);
  const [settings, menuCounts] = await Promise.all([
    getSiteSettings(),
    getAdminMenuCounts()
  ]);
  const displayName = session?.user?.name || session?.user?.email || "管理員";

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col border-r bg-card p-4 md:flex">
        <Link href="/" className="mb-6 block shrink-0 text-lg font-semibold hover:text-primary">
          {settings.adminSiteName}
        </Link>
        <AdminSidebarScroll className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1 text-sm">
          {adminNav.map((section) => (
            <div key={section.label} className="space-y-1">
              <p className="px-3 pt-4 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 first:pt-0">
                {section.label}
              </p>
              {section.items.map((item) => (
                <div key={item.href}>
                  <Link
                    href={item.href}
                    className="flex items-center justify-between rounded-md px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <span>{item.label}</span>
                    <AdminMenuBadge count={adminMenuBadgeCount(item.badge, menuCounts)} />
                  </Link>
                  {item.children ? (
                    <div className="ml-3 border-l pl-3">
                      {item.children.map((child) => (
                        <Link
                          key={child.href}
                          href={child.href}
                          className="block rounded-md px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ))}
        </AdminSidebarScroll>
      </aside>
      <main className="p-5 md:ml-56 md:p-8">
        <header className="mb-8 flex flex-col gap-4 border-b pb-5 md:flex-row md:items-start md:justify-between">
          <section>
            <h1 className="text-3xl font-semibold">{title}</h1>
            <p className="mt-2 text-muted-foreground">{description}</p>
          </section>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">{displayName}</span>
            <LogoutButton />
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
