import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";

const settingsCards = [
  {
    href: "/admin/settings/site",
    title: "站点基础设置",
    description: "管理站点名称、后台标题、公司信息、联系信息与产品列表基础参数。"
  },
  {
    href: "/admin/settings/languages",
    title: "语言设置",
    description: "选择前台启用语言和默认语言；禁用语言不会删除已有内容。"
  },
  {
    href: "/admin/settings/analytics",
    title: "数据统计与集成",
    description: "管理网站分析、Google Analytics 和外部服务集成。"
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
  }
];

export default function AdminSettingsPage() {
  return (
    <AdminShell title="站点配置" description="集中管理站点基础信息、语言、数据统计、Header 与 Footer。">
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
