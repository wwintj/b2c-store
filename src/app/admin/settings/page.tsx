import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import {
  getAiLocalizationSettings,
  toPublicAiLocalizationSettings
} from "@/lib/settings/ai-localization-settings";

type SettingsCard = {
  href: string;
  title: string;
  description: string;
  status?: string[];
};

const baseSettingsCards: SettingsCard[] = [
  {
    href: "/admin/settings/site",
    title: "站点基础设置",
    description: "管理站点名称、后台标题、时区、社媒链接与产品列表基础参数。"
  },
  {
    href: "/admin/settings/contact-channels",
    title: "联系方式",
    description: "统一管理电话、邮箱、地址、WhatsApp 和微信信息。"
  },
  {
    href: "/admin/settings/floating-contact",
    title: "浮动联系按钮",
    description: "控制电话、WhatsApp 和微信浮动按钮的设备范围与位置。"
  },
  {
    href: "/admin/settings/languages",
    title: "语言设置",
    description: "选择前台启用语言和默认语言；禁用语言不会删除已有内容。"
  },
  {
    href: "/admin/settings/authentication",
    title: "登录与注册",
    description: "只读检查客户 Google 登录的启用状态、凭据状态和 OAuth 回调地址。"
  },
];

export default async function AdminSettingsPage() {
  const aiSettings = toPublicAiLocalizationSettings(await getAiLocalizationSettings());
  const settingsCards: SettingsCard[] = [
    ...baseSettingsCards,
    {
      href: "/admin/settings/ai-content",
      title: "AI 内容生成",
      description: "配置 DeepSeek、模型、API Key 和全局术语表，为产品、博客、分类及媒体等模块提供 AI 草稿生成能力。",
      status: [
        aiSettings.deepseek.enabled ? "已启用" : "已停用",
        aiSettings.deepseek.hasApiKey ? "API Key 已配置" : "API Key 未配置",
        `当前模型：${aiSettings.deepseek.model}`
      ]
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

  return (
    <AdminShell title="站点配置" description="集中管理站点基础信息、联系方式、语言、数据统计、Header 与 Footer。">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {settingsCards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="rounded-lg border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
          >
            <h2 className="text-lg font-semibold">{card.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{card.description}</p>
            {card.status ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {card.status.map((item) => (
                  <span key={item} className="rounded-full border bg-background px-2.5 py-1 text-xs text-muted-foreground">
                    {item}
                  </span>
                ))}
              </div>
            ) : null}
          </Link>
        ))}
      </div>
    </AdminShell>
  );
}
