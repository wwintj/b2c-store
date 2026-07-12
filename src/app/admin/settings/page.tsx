import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";

const settingsCards = [
  {
    href: "/admin/settings/site",
    title: "站点基础设置",
    description: "管理站点名称、后台标题、公司信息、联系信息与产品列表基础参数。"
  },
  {
    href: "/admin/settings/home",
    title: "首页内容",
    description: "管理首页 SEO 标题、关键词、描述和首页专属 metadata。"
  },
  {
    href: "/admin/settings/header",
    title: "Header 导航",
    description: "管理前台顶部导航菜单、链接、排序和启用状态。"
  },
  {
    href: "/admin/settings/footer",
    title: "Footer 页脚",
    description: "管理前台 Footer 栏目、栏目顺序、多语言链接和显示内容。"
  },
  {
    href: "/admin/settings/languages",
    title: "语言设置",
    description: "选择前台启用语言和默认语言；禁用语言不会删除已有内容。"
  },
  {
    href: "/admin/cart-settings",
    title: "购物车设置",
    description: "管理前台购物车启用状态和购买路径。"
  },
  {
    href: "/admin/payments",
    title: "支付设置",
    description: "管理 Stripe、PayPal、支付宝和微信支付等支付方式。"
  },
  {
    href: "/admin/settings/currency",
    title: "货币与汇率",
    description: "管理多币种展示、默认货币和汇率配置。"
  },
  {
    href: "/admin/notifications",
    title: "通知管理",
    description: "管理 Telegram、SMTP、Gmail API 和后台通知事件。"
  },
  {
    href: "/admin/seo",
    title: "SEO 设置",
    description: "管理全站 SEO、sitemap、robots、IndexNow 和搜索引擎提交。"
  },
  {
    href: "/admin/settings/launch-checklist",
    title: "上线检查",
    description: "只读汇总站点上线前关键配置，快速发现 blocker、warning 和跳过项。"
  },
  {
    href: "/admin/settings/production-health",
    title: "生产健康检查",
    description: "只读检查生产环境版本、数据库、文件存储、通知、支付、安全和备份建议。"
  },
  {
    href: "/admin/settings/legal-pages",
    title: "Legal Pages",
    description: "管理 Privacy Policy 与 Cookie Policy 的启用状态和多语言 Markdown 内容。"
  },
  {
    href: "/admin/seo/cookie-consent",
    title: "Cookie Consent",
    description: "管理前台 Cookie 提示、偏好弹窗和合规展示。"
  },
  {
    href: "/admin/audit-logs",
    title: "操作日志",
    description: "查看后台关键操作记录和安全审计信息。"
  }
];

export default function AdminSettingsPage() {
  return (
    <AdminShell title="站点配置" description="按职责拆分管理基础设置、首页、Header 与 Footer。">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {settingsCards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="rounded-lg border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
          >
            <h2 className="text-lg font-semibold">{card.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{card.description}</p>
          </Link>
        ))}
      </div>
    </AdminShell>
  );
}
