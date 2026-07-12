import Link from "next/link";
import { AdminSidebarNav, type AdminNavSection } from "@/components/admin-sidebar-nav";
import { AdminSidebarScroll } from "@/components/admin-sidebar-scroll";
import { LogoutButton } from "@/components/admin/logout-button";
import { AdminUnsavedChangesProvider } from "@/components/admin/unsaved-changes-provider";
import { getAdminMenuCounts } from "@/lib/admin/admin-menu-counts";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getSiteSettings } from "@/lib/settings/site-settings";

const adminNav: AdminNavSection[] = [
  {
    id: "overview",
    label: "總覽",
    items: [
      { href: "/admin", label: "儀表盤" },
      { href: "/admin/seo/check", label: "SEO 檢查" }
    ]
  },
  {
    id: "products",
    label: "商品管理",
    items: [
      { href: "/admin/products", label: "全部產品" },
      { href: "/admin/products/new", label: "新增產品" },
      { href: "/admin/categories", label: "商品分類" },
      { href: "/admin/products/deleted", label: "已刪除產品" },
      { href: "/admin/reviews", label: "商品評價", badge: "reviews" }
    ]
  },
  {
    id: "orders",
    label: "訂單管理",
    items: [
      { href: "/admin/orders", label: "全部訂單", badge: "orders" }
    ]
  },
  {
    id: "customers",
    label: "客戶管理",
    items: [
      { href: "/admin/customers", label: "客户概览" },
      { href: "/admin/users", label: "用戶列表" },
      { href: "/admin/contact/messages", label: "访客留言 / 询盘", badge: "contactMessages" },
      { href: "/admin/customers/tickets", label: "客户工单" }
    ]
  },
  {
    id: "content",
    label: "內容管理",
    items: [
      { href: "/admin/faqs", label: "FAQ 管理" },
      { href: "/admin/content/policies", label: "政策頁面" },
      { href: "/admin/content/contact-us", label: "Contact Us 頁面" },
      { href: "/admin/about", label: "關於我們" }
    ]
  },
  {
    id: "media",
    label: "媒體庫",
    items: [
      { href: "/admin/media", label: "全部媒體" },
      { href: "/admin/media/upload", label: "上傳媒體" },
      { href: "/admin/media/seo-audit", label: "SEO 檢查" }
    ]
  },
  {
    id: "blog",
    label: "博客管理",
    items: [
      { href: "/admin/blog/posts", label: "所有文章" },
      { href: "/admin/blog/posts/new", label: "新增文章" },
      { href: "/admin/blog/categories", label: "分類目錄" },
      { href: "/admin/blog/tags", label: "標籤" },
      { href: "/admin/blog/settings", label: "博客设置" }
    ]
  },
  {
    id: "payments",
    label: "支付設置",
    items: [
      { href: "/admin/payments", label: "支付概覽" },
      { href: "/admin/payments/stripe", label: "Stripe" },
      { href: "/admin/payments/paypal", label: "PayPal" },
      { href: "/admin/payments/alipay", label: "支付寶" },
      { href: "/admin/payments/wechat-pay", label: "微信支付" }
    ]
  },
  {
    id: "notifications",
    label: "通知管理",
    items: [
      { href: "/admin/notifications", label: "通知概覽" },
      { href: "/admin/notifications/telegram", label: "Telegram 通知" },
      { href: "/admin/notifications/smtp", label: "SMTP 通知" },
      { href: "/admin/notifications/gmail", label: "Gmail API 通知" },
      { href: "/admin/notifications/events", label: "通知事件設置" }
    ]
  },
  {
    id: "site-config",
    label: "站點配置",
    items: [
      { href: "/admin/settings/site", label: "基礎設定" },
      { href: "/admin/settings/currency", label: "货币与汇率" },
      { href: "/admin/settings/languages", label: "语言设置" },
      { href: "/admin/settings/home", label: "首頁設定" },
      { href: "/admin/settings/header", label: "Header 導航" },
      { href: "/admin/settings/footer", label: "Footer 頁腳" },
      { href: "/admin/settings/legal-pages", label: "Legal Pages" },
      { href: "/admin/settings/launch-checklist", label: "上线检查" },
      { href: "/admin/settings/production-health", label: "生产健康检查" }
    ]
  },
  {
    id: "marketing",
    label: "營銷管理",
    items: [
      { href: "/admin/marketing/email-subscription", label: "郵件訂閱" },
      { href: "/admin/seo", label: "SEO 設置" },
      { href: "/admin/seo/cookie-consent", label: "Cookie Consent" },
      { href: "/admin/seo/ai-localization", label: "AI Localization" },
      { href: "/admin/seo/search-engines", label: "搜索引擎提交" },
      { href: "/admin/seo/url-lifecycle", label: "URL Lifecycle" },
      { href: "/admin/coupons", label: "優惠碼管理" }
    ]
  },
  {
    id: "system",
    label: "系統設定",
    items: [
      { href: "/admin/cart-settings", label: "購物車設定" },
      { href: "/admin/shipping", label: "配送設置" },
      { href: "/admin/tax", label: "稅費設置" },
      { href: "/admin/security/login-attempts", label: "登入安全" },
      { href: "/admin/change-password", label: "修改密碼" },
      { href: "/admin/audit-logs", label: "操作日志" }
    ]
  }
];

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
    <AdminUnsavedChangesProvider>
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col border-r bg-card p-4 md:flex">
        <Link href="/" className="mb-6 block shrink-0 text-lg font-semibold hover:text-primary">
          {settings.adminSiteName}
        </Link>
        <AdminSidebarScroll className="min-h-0 flex-1 overflow-y-auto pr-1 text-sm">
          <AdminSidebarNav sections={adminNav} counts={menuCounts} />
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
    </AdminUnsavedChangesProvider>
  );
}
