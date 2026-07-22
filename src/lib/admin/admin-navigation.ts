import type { AdminMenuCounts } from "@/lib/admin/admin-menu-counts";

export type AdminNavItem = {
  href: string;
  label: string;
  badge?: keyof AdminMenuCounts;
};

export type AdminNavSection = {
  id: string;
  label: string;
  items: AdminNavItem[];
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
    id: "inquiries",
    label: "客户沟通",
    items: [
      { href: "/admin/contact/messages", label: "访客留言与询盘", badge: "contactMessages" },
      { href: "/admin/customers/tickets", label: "客户工单", badge: "customerTickets" }
    ]
  },
  {
    id: "customers",
    label: "客户管理",
    items: [
      { href: "/admin/customers", label: "客户概览" },
      { href: "/admin/marketing/email-subscription", label: "邮件订阅" }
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
      { href: "/admin/seo/cookie-consent", label: "Cookie Consent" },
      { href: "/admin/seo/ai-localization", label: "AI 多语言与 SEO 生成" }
    ]
  },
  {
    id: "seo",
    label: "SEO 管理",
    items: [
      { href: "/admin/seo", label: "SEO 概览" },
      { href: "/admin/seo/settings", label: "基础 SEO 设置" },
      { href: "/admin/seo/check", label: "SEO 综合检查" },
      { href: "/admin/seo/url-lifecycle", label: "URL 管理" },
      { href: "/admin/seo/search-engines", label: "搜索引擎" }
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
      { href: "/admin/cart-settings", label: "购物车设置" },
      { href: "/admin/payments", label: "支付概览" },
      { href: "/admin/payments/stripe", label: "Stripe" },
      { href: "/admin/payments/paypal", label: "PayPal" },
      { href: "/admin/payments/alipay", label: "支付宝" },
      { href: "/admin/payments/wechat-pay", label: "微信支付" },
      { href: "/admin/settings/currency", label: "货币与汇率" },
      { href: "/admin/shipping", label: "配送设置" },
      { href: "/admin/tax", label: "税费设置" },
      { href: "/admin/coupons", label: "优惠码管理" }
    ]
  },
  {
    id: "site-config",
    label: "站点配置",
    items: [
      { href: "/admin/settings", label: "设置总览" },
      { href: "/admin/settings/site", label: "基础设置" },
      { href: "/admin/settings/languages", label: "语言设置" },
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
      { href: "/admin/users", label: "用户管理" },
      { href: "/admin/security/login-attempts", label: "登录安全" },
      { href: "/admin/change-password", label: "修改密码" },
      { href: "/admin/audit-logs", label: "操作日志" }
    ]
  }
];

export function isActiveAdminPath(pathname: string, href: string) {
  if (href === "/admin") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function findActiveAdminItemHref(pathname: string, sections: AdminNavSection[] = adminNav) {
  const matchingItems = sections
    .flatMap((section) => section.items)
    .filter((item) => isActiveAdminPath(pathname, item.href))
    .sort((a, b) => b.href.length - a.href.length);

  return matchingItems[0]?.href ?? null;
}

export function findActiveAdminSectionId(pathname: string, sections: AdminNavSection[] = adminNav) {
  const activeHref = findActiveAdminItemHref(pathname, sections);
  return sections.find((section) => section.items.some((item) => item.href === activeHref))?.id ?? null;
}
