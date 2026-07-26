import type { AdminMenuCounts } from "@/lib/admin/admin-menu-counts";

export type AdminNavItem = {
  href: string;
  label: string;
  badge?: keyof AdminMenuCounts;
  activePrefixes?: string[];
};

export type AdminNavSection = {
  id: string;
  label: string;
  items: AdminNavItem[];
  badgeKeys?: Array<keyof AdminMenuCounts>;
  autoOpenWhenBadged?: boolean;
};

export const adminNav: AdminNavSection[] = [
  {
    id: "overview",
    label: "仪表盘",
    items: [{ href: "/admin", label: "站点总览" }]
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
    id: "orders",
    label: "订单管理",
    items: [{ href: "/admin/orders", label: "全部订单", badge: "orders" }]
  },
  {
    id: "customers",
    label: "客户管理",
    badgeKeys: ["contactMessages", "customerTickets"],
    autoOpenWhenBadged: true,
    items: [
      { href: "/admin/customers", label: "客户概览" },
      { href: "/admin/contact/messages", label: "访客留言与询盘", badge: "contactMessages" },
      { href: "/admin/customers/tickets", label: "客户工单", badge: "customerTickets" },
      { href: "/admin/marketing/email-subscription", label: "邮件订阅" }
    ]
  },
  {
    id: "content",
    label: "页面管理",
    items: [
      { href: "/admin/content/home", label: "首页" },
      { href: "/admin/about", label: "关于我们" },
      { href: "/admin/content/contact-us", label: "联系我们" },
      { href: "/admin/faqs", label: "FAQ 管理" },
      {
        href: "/admin/content/legal",
        label: "法律与合规",
        activePrefixes: [
          "/admin/content/policies",
          "/admin/settings/legal-pages",
          "/admin/seo/cookie-consent"
        ]
      }
    ]
  },
  {
    id: "seo",
    label: "SEO 管理",
    items: [
      { href: "/admin/seo", label: "SEO 概览" },
      { href: "/admin/seo/check", label: "SEO 综合检查" },
      { href: "/admin/seo/settings", label: "站点 SEO 设置" },
      { href: "/admin/seo/search-engines", label: "搜索引擎" },
      { href: "/admin/seo/url-lifecycle", label: "URL 管理" }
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
      { href: "/admin/notifications/events", label: "通知事件设置" },
      { href: "/admin/notifications/leads", label: "客户沟通通知规则" }
    ]
  },
  {
    id: "store-settings",
    label: "商店设置",
    items: [
      { href: "/admin/store-settings", label: "商店概览" },
      { href: "/admin/cart-settings", label: "销售设置" },
      { href: "/admin/payments", label: "支付设置" },
      {
        href: "/admin/checkout-settings",
        label: "结账与计费",
        activePrefixes: ["/admin/settings/currency", "/admin/shipping", "/admin/tax"]
      },
      { href: "/admin/coupons", label: "优惠码管理" }
    ]
  },
  {
    id: "site-config",
    label: "站点配置",
    items: [
      { href: "/admin/settings", label: "站点配置概览" },
      { href: "/admin/settings/site", label: "基础设置" },
      { href: "/admin/settings/contact-channels", label: "联系方式" },
      { href: "/admin/settings/floating-contact", label: "浮动联系按钮" },
      { href: "/admin/settings/languages", label: "语言设置" },
      { href: "/admin/settings/authentication", label: "登录与注册" },
      {
        href: "/admin/settings/ai-content",
        label: "AI 内容生成",
        activePrefixes: ["/admin/seo/ai-localization"]
      },
      { href: "/admin/settings/analytics", label: "数据统计与集成" },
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
      { href: "/admin/users", label: "账户与权限" },
      {
        href: "/admin/security",
        label: "安全中心",
        activePrefixes: [
          "/admin/security/login-attempts",
          "/admin/security/locks",
          "/admin/change-password"
        ]
      },
      { href: "/admin/audit-logs", label: "操作日志" }
    ]
  }
];

function matchesAdminPath(pathname: string, candidate: string) {
  if (candidate === "/admin") return pathname === candidate;
  return pathname === candidate || pathname.startsWith(`${candidate}/`);
}

function activeMatchLength(pathname: string, item: AdminNavItem) {
  return [item.href, ...(item.activePrefixes ?? [])].reduce(
    (longest, candidate) => matchesAdminPath(pathname, candidate)
      ? Math.max(longest, candidate.length)
      : longest,
    -1
  );
}

export function isActiveAdminPath(pathname: string, item: AdminNavItem | string) {
  return activeMatchLength(
    pathname,
    typeof item === "string" ? { href: item, label: item } : item
  ) >= 0;
}

export function findActiveAdminItemHref(pathname: string, sections: AdminNavSection[] = adminNav) {
  const matchingItems = sections
    .flatMap((section) => section.items)
    .map((item) => ({ item, matchLength: activeMatchLength(pathname, item) }))
    .filter(({ matchLength }) => matchLength >= 0)
    .sort((a, b) => b.matchLength - a.matchLength || b.item.href.length - a.item.href.length);

  return matchingItems[0]?.item.href ?? null;
}

export function findActiveAdminSectionId(pathname: string, sections: AdminNavSection[] = adminNav) {
  const activeHref = findActiveAdminItemHref(pathname, sections);
  return sections.find((section) => section.items.some((item) => item.href === activeHref))?.id ?? null;
}
