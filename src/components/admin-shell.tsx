import Link from "next/link";
import { cookies } from "next/headers";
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
    label: "仪表盘",
    items: [
      { href: "/admin", label: "运营总览" }
    ]
  },
  {
    id: "blog",
    label: "博客管理",
    items: [
      { href: "/admin/blog/posts", label: "文章列表" },
      { href: "/admin/blog/posts/new", label: "新建文章" },
      { href: "/admin/blog/categories", label: "分类管理" },
      { href: "/admin/blog/tags", label: "标签管理" },
      { href: "/admin/blog/settings", label: "Blog 设置" }
    ]
  },
  {
    id: "products",
    label: "产品管理",
    items: [
      { href: "/admin/products", label: "产品列表" },
      { href: "/admin/products/new", label: "新增产品" },
      { href: "/admin/categories", label: "产品分类" },
      { href: "/admin/products/deleted", label: "已删除产品" },
      { href: "/admin/reviews", label: "商品评价", badge: "reviews" }
    ]
  },
  {
    id: "inquiries",
    label: "询盘管理",
    items: [
      { href: "/admin/contact/messages", label: "访客留言 / 询盘", badge: "contactMessages" },
      { href: "/admin/customers/tickets", label: "客户工单" },
      { href: "/admin/notifications/leads", label: "询盘通知规则" }
    ]
  },
  {
    id: "customers",
    label: "客户管理",
    items: [
      { href: "/admin/customers", label: "客户概览" }
    ]
  },
  {
    id: "orders",
    label: "订单管理",
    items: [
      { href: "/admin/orders", label: "全部订单", badge: "orders" }
    ]
  },
  {
    id: "media",
    label: "媒体库",
    items: [
      { href: "/admin/media", label: "媒体文件" },
      { href: "/admin/media/upload", label: "上传媒体" },
      { href: "/admin/media/seo-audit", label: "Media SEO Audit" }
    ]
  },
  {
    id: "seo",
    label: "SEO 管理",
    items: [
      { href: "/admin/seo", label: "SEO 设置" },
      { href: "/admin/seo/check", label: "Live URL Checks" },
      { href: "/admin/seo/url-lifecycle", label: "URL Lifecycle" },
      { href: "/admin/seo/search-engines", label: "搜索引擎提交" },
      { href: "/admin/seo/ai-localization", label: "AI Localization" }
    ]
  },
  {
    id: "notifications",
    label: "通知管理",
    items: [
      { href: "/admin/notifications", label: "通知概览" },
      { href: "/admin/notifications/telegram", label: "Telegram 通知" },
      { href: "/admin/notifications/smtp", label: "SMTP 通知" },
      { href: "/admin/notifications/gmail", label: "Gmail API 通知" },
      { href: "/admin/notifications/events", label: "通知事件设置" }
    ]
  },
  {
    id: "content",
    label: "页面内容",
    items: [
      { href: "/admin/settings/home", label: "首页内容" },
      { href: "/admin/about", label: "关于我们" },
      { href: "/admin/content/contact-us", label: "Contact Us 页面" },
      { href: "/admin/faqs", label: "FAQ 管理" },
      { href: "/admin/content/policies", label: "政策页面" },
      { href: "/admin/settings/legal-pages", label: "Legal Pages" },
      { href: "/admin/seo/cookie-consent", label: "Cookie Consent" }
    ]
  },
  {
    id: "store-settings",
    label: "商店设置",
    items: [
      { href: "/admin/cart-settings", label: "购物车设置" },
      { href: "/admin/payments", label: "支付概览" },
      { href: "/admin/payments/stripe", label: "Stripe" },
      { href: "/admin/payments/paypal", label: "PayPal" },
      { href: "/admin/payments/alipay", label: "支付宝" },
      { href: "/admin/payments/wechat-pay", label: "微信支付" },
      { href: "/admin/settings/currency", label: "货币与汇率" },
      { href: "/admin/shipping", label: "配送设置" },
      { href: "/admin/tax", label: "税费设置" },
      { href: "/admin/coupons", label: "优惠码管理" },
      { href: "/admin/marketing/email-subscription", label: "邮件订阅" }
    ]
  },
  {
    id: "site-config",
    label: "站点配置",
    items: [
      { href: "/admin/settings", label: "设置总览" },
      { href: "/admin/settings/site", label: "基础设置" },
      { href: "/admin/settings/languages", label: "语言设置" },
      { href: "/admin/settings/header", label: "Header 导航" },
      { href: "/admin/settings/footer", label: "Footer 页脚" }
    ]
  },
  {
    id: "checks",
    label: "检查中心",
    items: [
      { href: "/admin/settings/launch-checklist", label: "上线检查" },
      { href: "/admin/settings/production-health", label: "生产健康检查" }
    ]
  },
  {
    id: "system",
    label: "系统管理",
    items: [
      { href: "/admin/users", label: "用户管理" },
      { href: "/admin/security/login-attempts", label: "登录安全" },
      { href: "/admin/change-password", label: "修改密码" },
      { href: "/admin/audit-logs", label: "操作日志" }
    ]
  }
];

const sidebarOpenGroupsCookieName = "b2c_admin_sidebar_open_groups";

function parseSidebarOpenGroups(rawValue: string | undefined, validIds: Set<string>) {
  if (!rawValue) {
    return [];
  }

  let decodedValue = rawValue;
  try {
    decodedValue = decodeURIComponent(rawValue);
  } catch {
    decodedValue = rawValue;
  }

  const uniqueIds = new Set<string>();
  decodedValue.split(",").forEach((item) => {
    const id = item.trim();
    if (validIds.has(id)) {
      uniqueIds.add(id);
    }
  });

  return Array.from(uniqueIds).slice(0, validIds.size);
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
  const cookieStore = await cookies();
  const validSidebarGroupIds = new Set(adminNav.map((section) => section.id));
  const initialOpenSidebarGroupIds = parseSidebarOpenGroups(
    cookieStore.get(sidebarOpenGroupsCookieName)?.value,
    validSidebarGroupIds
  );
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
        <AdminSidebarScroll
          data-admin-sidebar-scroll-container="true"
          className="min-h-0 flex-1 overflow-y-auto pr-1 text-sm [scrollbar-gutter:stable]"
        >
          <AdminSidebarNav
            sections={adminNav}
            counts={menuCounts}
            initialOpenGroupIds={initialOpenSidebarGroupIds}
          />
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
