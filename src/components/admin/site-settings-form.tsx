"use client";
/* eslint-disable @next/next/no-img-element */

import { useMemo, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { HeaderBrandingMediaPicker } from "@/components/admin/header-branding-media-picker";
import { getSocialMediaUrl, SocialMediaIcon, socialMediaPlatforms } from "@/components/social-media-links";
import { Button } from "@/components/ui/button";
import {
  updateFooterSettings,
  updateHeaderNavigationSettings,
  updateHomeSettings,
  updateSiteBasicsSettings
} from "@/lib/settings/site-settings-actions";
import type {
  FooterColumn,
  FooterColumnType,
  FooterConfigLink,
  FooterLocalizedText,
  FooterSettings,
  HeaderBrandingSettings,
  HeaderNavigationItem,
  HomeSeoSettings
} from "@/lib/settings/site-settings";
import { siteTimeZoneOptions } from "@/lib/site-time-zone";

const footerLocales = [
  ["zh", "中文"],
  ["en", "English"],
  ["es", "Español"],
  ["fr", "Français"],
  ["ru", "Русский"],
  ["ar", "العربية"]
] as const;

const footerColumnTypeLabels: Record<FooterColumnType, string> = {
  companyInfo: "公司信息",
  customLinks: "自定义链接",
  productCategories: "产品分类",
  legalPages: "法律政策"
};

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function defaultLocalizedText(text: string): FooterLocalizedText {
  return {
    zh: text,
    en: text,
    es: text,
    fr: text,
    ru: text,
    ar: text
  };
}

function normalizeFooterColumnsForSave(columns: FooterColumn[]) {
  return columns.map((column, columnIndex) => ({
    ...column,
    sortOrder: (columnIndex + 1) * 10,
    links: column.links.map((link, linkIndex) => ({
      ...link,
      sortOrder: (linkIndex + 1) * 10
    }))
  }));
}

function newFooterColumn(type: FooterColumnType): FooterColumn {
  return {
    id: createId("footer-column"),
    type,
    enabled: true,
    sortOrder: 100,
    title: defaultLocalizedText(footerColumnTypeLabels[type]),
    links: [],
    options: {
      maxItems: type === "productCategories" ? 12 : undefined,
      showDescription: true,
      showContact: true,
      showSocial: true
    }
  };
}

function newFooterLink(): FooterConfigLink {
  return {
    id: createId("footer-link"),
    enabled: true,
    sortOrder: 100,
    label: defaultLocalizedText("新链接"),
    href: "/",
    openInNewTab: false
  };
}

function SettingsStatusToast({ status }: { status: "idle" | "saved" | "error" }) {
  if (status === "saved") {
    return (
      <div className="fixed right-5 top-5 z-50 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 shadow-lg">
        设置已保存。
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="fixed right-5 top-5 z-50 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive shadow-lg">
        保存失败，请稍后再试。
      </div>
    );
  }

  return null;
}

export function SiteBasicsSettingsForm({
  frontendSiteName,
  adminSiteName,
  siteTimeZone,
  productsPerPage,
  footerSettings
}: {
  frontendSiteName: string;
  adminSiteName: string;
  siteTimeZone: string;
  productsPerPage: number;
  footerSettings: FooterSettings;
}) {
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setToast(null);
        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          try {
            const result = await updateSiteBasicsSettings(formData);
            setToast({
              id: Date.now(),
              type: result.ok ? "success" : "error",
              message: result.message
            });
          } catch {
            setToast({ id: Date.now(), type: "error", message: "保存失败，请稍后再试。" });
          }
        });
      }}
    >
      <section className="space-y-4 rounded-md border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">站点基础设置</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            管理前台、后台标题和产品列表基础参数。
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block space-y-2 text-sm">
            <span className="font-medium">前台网站标题</span>
            <input name="frontendSiteName" defaultValue={frontendSiteName} className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">后台系统标题</span>
            <input name="adminSiteName" defaultValue={adminSiteName} className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">站点时区</span>
            <select
              name="siteTimeZone"
              defaultValue={siteTimeZone}
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              {!siteTimeZoneOptions.some((option) => option.value === siteTimeZone) ? (
                <option value={siteTimeZone}>当前配置（{siteTimeZone}）</option>
              ) : null}
              {siteTimeZoneOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}（{option.value}）
                </option>
              ))}
            </select>
            <span className="text-xs leading-5 text-muted-foreground">
              用于站点总览的“今日”、最近 7 天统计和时间显示；数据库仍以 UTC 保存。
            </span>
          </label>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">产品列表每页显示数量</span>
            <input name="productsPerPage" type="number" min="3" max="60" defaultValue={productsPerPage} className="h-10 w-full rounded-md border bg-background px-3" />
            <span className="text-xs text-muted-foreground">允许范围：3 - 60，默认 9。</span>
          </label>
        </div>
      </section>

      <section className="space-y-4 rounded-md border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">公司与联系方式</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            这些信息供 Footer 的公司信息栏目复用。
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block space-y-2 text-sm">
            <span className="font-medium">页脚公司名称</span>
            <input name="footerCompanyName" defaultValue={footerSettings.companyName} className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">联系邮箱</span>
            <input name="footerContactEmail" defaultValue={footerSettings.contactEmail} className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">联系电话</span>
            <input name="footerPhone" defaultValue={footerSettings.phone} className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">联系地址</span>
            <input name="footerAddress" defaultValue={footerSettings.address} className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <label className="block space-y-2 text-sm md:col-span-2">
            <span className="font-medium">页脚简介</span>
            <textarea name="footerDescription" defaultValue={footerSettings.description} className="min-h-20 w-full rounded-md border bg-background px-3 py-2" />
          </label>
          <label className="block space-y-2 text-sm md:col-span-2">
            <span className="font-medium">版权文字</span>
            <input name="footerCopyright" defaultValue={footerSettings.copyright} className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
        </div>
      </section>

      <section className="space-y-4 rounded-md border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">社群媒体链接</h2>
          <p className="mt-1 text-sm text-muted-foreground">仅填写需要在 Footer 展示的平台；留空的平台不会显示。</p>
        </div>
        <div className="space-y-3">
          {socialMediaPlatforms.map((platform) => (
            <div key={platform.key} className="grid gap-3 rounded-md border bg-muted/20 p-3 text-sm sm:grid-cols-[auto_180px_minmax(0,1fr)] sm:items-center">
              <label className="flex items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  name={`${platform.fieldName}Enabled`}
                  value="true"
                  defaultChecked={footerSettings.socialLinks[platform.key].enabled}
                  className="h-4 w-4"
                />
                启用
              </label>
              <span className="flex items-center gap-2 font-medium">
                <SocialMediaIcon platform={platform.key} className="h-5 w-5 text-muted-foreground" />
                {platform.label}
              </span>
              <label className="min-w-0">
                <span className="sr-only">{platform.label} URL</span>
                <input
                  type="url"
                  inputMode="url"
                  name={platform.fieldName}
                  defaultValue={getSocialMediaUrl(footerSettings.socialLinks, platform.key)}
                  placeholder="https://..."
                  className="h-10 min-w-0 w-full rounded-md border bg-background px-3"
                />
              </label>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">链接为空可正常保存；非空链接必须以 http:// 或 https:// 开头。</p>
      </section>

      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "保存中..." : "保存基础设置"}
      </Button>
    </form>
  );
}

export function HomeSettingsForm({ homeSeoSettings }: { homeSeoSettings: HomeSeoSettings }) {
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setStatus("idle");
        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          try {
            const result = await updateHomeSettings(formData);
            setStatus(result.ok ? "saved" : "error");
          } catch {
            setStatus("error");
          }
        });
      }}
    >
      <section className="space-y-4 rounded-md border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">首页 SEO 设置</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            这些字段用于首页 metadata；Permalink 目前只保存展示，不改变首页路由。
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block space-y-2 text-sm">
            <span className="font-medium">首页 Focus Keyword</span>
            <input name="homeSeoFocusKeyword" defaultValue={homeSeoSettings.focusKeyword} className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">首页 SEO 标题</span>
            <input name="homeSeoTitle" defaultValue={homeSeoSettings.title} className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">首页 Permalink</span>
            <input name="homeSeoPermalink" defaultValue={homeSeoSettings.permalink} className="h-10 w-full rounded-md border bg-background px-3" />
          </label>
          <label className="block space-y-2 text-sm md:col-span-2">
            <span className="font-medium">首页 Meta Description</span>
            <textarea name="homeSeoDescription" defaultValue={homeSeoSettings.description} className="min-h-20 w-full rounded-md border bg-background px-3 py-2" />
          </label>
        </div>
      </section>

      <SettingsStatusToast status={status} />
      <Button type="submit" disabled={pending}>
        保存首页设置
      </Button>
    </form>
  );
}

export function HeaderNavigationSettingsForm({
  headerNavigationItems,
  headerBranding
}: {
  headerNavigationItems: HeaderNavigationItem[];
  headerBranding: HeaderBrandingSettings;
}) {
  const [items, setItems] = useState(headerNavigationItems);
  const [branding, setBranding] = useState(headerBranding);
  const [pickerTarget, setPickerTarget] = useState<"desktopLogoUrl" | "mobileLogoUrl" | "faviconUrl" | null>(null);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();
  const serializedItems = useMemo(() => JSON.stringify(items), [items]);

  function updateItem(
    index: number,
    field: keyof HeaderNavigationItem,
    value: string | boolean
  ) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]: field === "sortOrder" ? Number(value) || 0 : value
            }
          : item
      )
    );
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setStatus("idle");
        const formData = new FormData(event.currentTarget);
        formData.set("headerNavigationItems", serializedItems);
        startTransition(async () => {
          try {
            const result = await updateHeaderNavigationSettings(formData);
            setStatus(result.ok ? "saved" : "error");
          } catch {
            setStatus("error");
          }
        });
      }}
    >
      <section className="space-y-5 rounded-md border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">品牌与移动端显示</h2>
          <p className="mt-1 text-sm text-muted-foreground">配置全站 Header Logo、手机端短名称、语言快捷入口和浏览器 Favicon。</p>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {([
            ["desktopLogoUrl", "桌面端 Logo", "推荐 240×80px；前台高度限制 40px，最大宽度 220px。"],
            ["mobileLogoUrl", "手机端 Logo", "推荐 160×48px；前台高度限制 32px，最大宽度 140px。"],
            ["faviconUrl", "Favicon", "推荐 512×512px，支持浏览器可显示的 PNG / ICO / SVG。"]
          ] as const).map(([field, label, hint]) => <div key={field} className="space-y-3 rounded-md border p-3">
            <label className="block space-y-2 text-sm"><span className="font-medium">{label}</span><input name={field} value={branding[field]} onChange={(event) => setBranding((current) => ({ ...current, [field]: event.target.value }))} placeholder="/uploads/... 或 https://..." className="h-10 w-full rounded-md border bg-background px-3" /></label>
            <p className="text-xs leading-5 text-muted-foreground">{hint}</p>
            <div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" onClick={() => setPickerTarget(field)}>从媒体库选择</Button><Button type="button" size="sm" variant="ghost" disabled={!branding[field]} onClick={() => setBranding((current) => ({ ...current, [field]: "" }))}>清除</Button></div>
            {branding[field] ? <div className="flex h-24 items-center justify-center overflow-hidden rounded-md border bg-muted/30 p-2"><img src={branding[field]} alt={`${label} 预览`} className={field === "faviconUrl" ? "h-16 w-16 object-contain" : "max-h-20 max-w-full object-contain"} /></div> : <div className="flex h-24 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">暂无预览</div>}
          </div>)}
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3"><div><h3 className="font-medium">Logo ALT</h3><p className="text-xs text-muted-foreground">Fallback：当前语言 → English → 中文 → 站点名称。</p></div><div className="grid gap-3 sm:grid-cols-2">{footerLocales.map(([locale, label]) => <label key={`logo-alt-${locale}`} className="block space-y-1 text-sm"><span>{label}</span><input name={`logoAlt_${locale}`} defaultValue={branding.logoAlt[locale] || ""} className="h-9 w-full rounded-md border bg-background px-2" /></label>)}</div></div>
          <div className="space-y-3"><div><h3 className="font-medium">手机端短站点名称</h3><p className="text-xs text-muted-foreground">建议不超过 12 个英文字符或 6 个中文字符；前台会自动截断。</p></div><div className="grid gap-3 sm:grid-cols-2">{footerLocales.map(([locale, label]) => <label key={`mobile-name-${locale}`} className="block space-y-1 text-sm"><span>{label}</span><input name={`mobileShortSiteName_${locale}`} defaultValue={branding.mobileShortSiteName[locale] || ""} className="h-9 w-full rounded-md border bg-background px-2" /></label>)}</div></div>
        </div>

        <label className="flex items-start gap-3 rounded-md border p-3 text-sm"><input type="checkbox" name="showMobileLanguageShortcut" checked={branding.showMobileLanguageShortcut} onChange={(event) => setBranding((current) => ({ ...current, showMobileLanguageShortcut: event.target.checked }))} className="mt-0.5 h-4 w-4" /><span><strong className="block font-medium">显示手机端语言快捷按钮</strong><span className="text-muted-foreground">关闭后仅隐藏 Header 顶部短码，抽屉内完整语言列表仍然保留。</span></span></label>
      </section>

      <section className="space-y-4 rounded-md border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">Header 导航</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            管理前台 Header 导航链接，按排序值从小到大显示。
          </p>
        </div>
        <input type="hidden" name="headerNavigationItems" value={serializedItems} />
        <div className="overflow-x-auto rounded-md border">
          <table className="min-w-[840px] w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-3 py-2 font-medium">中文标签</th>
                <th className="px-3 py-2 font-medium">英文标签</th>
                <th className="px-3 py-2 font-medium">链接</th>
                <th className="px-3 py-2 font-medium">排序</th>
                <th className="px-3 py-2 font-medium">启用</th>
                <th className="px-3 py-2 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={`${item.href}-${index}`} className="border-t">
                  <td className="px-3 py-2">
                    <input value={item.labelZh} onChange={(event) => updateItem(index, "labelZh", event.target.value)} className="h-9 w-full rounded-md border bg-background px-2" />
                  </td>
                  <td className="px-3 py-2">
                    <input value={item.labelEn} onChange={(event) => updateItem(index, "labelEn", event.target.value)} className="h-9 w-full rounded-md border bg-background px-2" />
                  </td>
                  <td className="px-3 py-2">
                    <input value={item.href} onChange={(event) => updateItem(index, "href", event.target.value)} className="h-9 w-full rounded-md border bg-background px-2" />
                  </td>
                  <td className="px-3 py-2">
                    <input type="number" value={item.sortOrder} onChange={(event) => updateItem(index, "sortOrder", event.target.value)} className="h-9 w-24 rounded-md border bg-background px-2" />
                  </td>
                  <td className="px-3 py-2">
                    <input type="checkbox" checked={item.enabled} onChange={(event) => updateItem(index, "enabled", event.target.checked)} className="h-4 w-4" />
                  </td>
                  <td className="px-3 py-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                      删除
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            setItems((current) => [
              ...current,
              {
                labelZh: "新导航",
                labelEn: "New link",
                href: "/",
                enabled: true,
                sortOrder: (current.length + 1) * 10
              }
            ])
          }
        >
          新增导航
        </Button>
      </section>

      <SettingsStatusToast status={status} />
      <Button type="submit" disabled={pending}>
        保存 Header 设置
      </Button>
      <HeaderBrandingMediaPicker open={Boolean(pickerTarget)} onClose={() => setPickerTarget(null)} onSelect={(image) => { if (pickerTarget) setBranding((current) => ({ ...current, [pickerTarget]: image.url })); setPickerTarget(null); }} />
    </form>
  );
}

export function FooterSettingsForm({ footerSettings }: { footerSettings: FooterSettings }) {
  const [footerColumns, setFooterColumns] = useState(footerSettings.footerConfig.columns);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();
  const serializedFooterConfig = useMemo(
    () => JSON.stringify({ columns: normalizeFooterColumnsForSave(footerColumns) }),
    [footerColumns]
  );

  function updateFooterColumn(
    index: number,
    updater: (column: FooterColumn) => FooterColumn
  ) {
    setFooterColumns((current) =>
      current.map((column, columnIndex) => (columnIndex === index ? updater(column) : column))
    );
  }

  function moveFooterColumn(index: number, direction: -1 | 1) {
    setFooterColumns((current) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= current.length) {
        return current;
      }

      const next = [...current];
      const [item] = next.splice(index, 1);
      next.splice(targetIndex, 0, item);
      return next;
    });
  }

  function updateFooterLink(
    columnIndex: number,
    linkIndex: number,
    updater: (link: FooterConfigLink) => FooterConfigLink
  ) {
    updateFooterColumn(columnIndex, (column) => ({
      ...column,
      links: column.links.map((link, currentLinkIndex) =>
        currentLinkIndex === linkIndex ? updater(link) : link
      )
    }));
  }

  function moveFooterLink(columnIndex: number, linkIndex: number, direction: -1 | 1) {
    updateFooterColumn(columnIndex, (column) => {
      const targetIndex = linkIndex + direction;
      if (targetIndex < 0 || targetIndex >= column.links.length) {
        return column;
      }

      const nextLinks = [...column.links];
      const [item] = nextLinks.splice(linkIndex, 1);
      nextLinks.splice(targetIndex, 0, item);
      return {
        ...column,
        links: nextLinks
      };
    });
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setStatus("idle");
        const formData = new FormData(event.currentTarget);
        formData.set("footerConfig", serializedFooterConfig);
        startTransition(async () => {
          try {
            const result = await updateFooterSettings(formData);
            setStatus(result.ok ? "saved" : "error");
          } catch {
            setStatus("error");
          }
        });
      }}
    >
      <section className="space-y-4 rounded-md border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">Footer 页脚栏目</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            管理前台 Footer 栏目、链接与排序；公司信息内容在“基础设置”中维护。
          </p>
        </div>
        <input type="hidden" name="footerConfig" value={serializedFooterConfig} />
        <div className="flex flex-wrap gap-2">
          {(Object.keys(footerColumnTypeLabels) as FooterColumnType[]).map((type) => (
            <Button
              key={type}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFooterColumns((current) => [...current, newFooterColumn(type)])}
            >
              新增{footerColumnTypeLabels[type]}
            </Button>
          ))}
        </div>

        <div className="space-y-4">
          {footerColumns.map((column, columnIndex) => (
            <div key={column.id} className="space-y-4 rounded-md border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">
                    {footerColumnTypeLabels[column.type]} #{columnIndex + 1}
                  </p>
                  <p className="text-xs text-muted-foreground">ID: {column.id}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={column.enabled}
                      onChange={(event) =>
                        updateFooterColumn(columnIndex, (current) => ({
                          ...current,
                          enabled: event.target.checked
                        }))
                      }
                    />
                    启用
                  </label>
                  <Button type="button" variant="outline" size="sm" disabled={columnIndex === 0} onClick={() => moveFooterColumn(columnIndex, -1)}>
                    上移
                  </Button>
                  <Button type="button" variant="outline" size="sm" disabled={columnIndex === footerColumns.length - 1} onClick={() => moveFooterColumn(columnIndex, 1)}>
                    下移
                  </Button>
                  <Button type="button" variant="destructive" size="sm" onClick={() => setFooterColumns((current) => current.filter((_, index) => index !== columnIndex))}>
                    删除
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <label className="block space-y-2 text-sm">
                  <span className="font-medium">栏目类型</span>
                  <select
                    value={column.type}
                    onChange={(event) =>
                      updateFooterColumn(columnIndex, (current) => ({
                        ...current,
                        type: event.target.value as FooterColumnType
                      }))
                    }
                    className="h-10 w-full rounded-md border bg-background px-3"
                  >
                    {(Object.keys(footerColumnTypeLabels) as FooterColumnType[]).map((type) => (
                      <option key={type} value={type}>
                        {footerColumnTypeLabels[type]}
                      </option>
                    ))}
                  </select>
                </label>
                {column.type === "productCategories" ? (
                  <label className="block space-y-2 text-sm">
                    <span className="font-medium">最多显示分类数</span>
                    <input
                      type="number"
                      min="1"
                      max="24"
                      value={column.options.maxItems ?? 12}
                      onChange={(event) =>
                        updateFooterColumn(columnIndex, (current) => ({
                          ...current,
                          options: {
                            ...current.options,
                            maxItems: Math.max(1, Math.min(24, Number(event.target.value) || 12))
                          }
                        }))
                      }
                      className="h-10 w-full rounded-md border bg-background px-3"
                    />
                  </label>
                ) : null}
                {column.type === "companyInfo" ? (
                  <div className="space-y-2 text-sm">
                    <span className="font-medium">显示内容</span>
                    {[
                      ["showDescription", "简介"],
                      ["showContact", "联系方式"],
                      ["showSocial", "社群链接"]
                    ].map(([key, label]) => (
                      <label key={key} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={column.options[key as keyof FooterColumn["options"]] !== false}
                          onChange={(event) =>
                            updateFooterColumn(columnIndex, (current) => ({
                              ...current,
                              options: {
                                ...current.options,
                                [key]: event.target.checked
                              }
                            }))
                          }
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                {footerLocales.map(([locale, label]) => (
                  <label key={locale} className="block space-y-1 text-sm">
                    <span className="font-medium">标题 {label}</span>
                    <input
                      value={column.title[locale] ?? ""}
                      onChange={(event) =>
                        updateFooterColumn(columnIndex, (current) => ({
                          ...current,
                          title: {
                            ...current.title,
                            [locale]: event.target.value
                          }
                        }))
                      }
                      className="h-9 w-full rounded-md border bg-background px-2"
                    />
                  </label>
                ))}
              </div>

              {column.type === "customLinks" ? (
                <div className="space-y-3 rounded-md border bg-muted/20 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold">自定义链接</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateFooterColumn(columnIndex, (current) => ({
                          ...current,
                          links: [...current.links, newFooterLink()]
                        }))
                      }
                    >
                      添加链接
                    </Button>
                  </div>
                  {column.links.length ? (
                    <div className="space-y-3">
                      {column.links.map((link, linkIndex) => (
                        <div key={link.id} className="space-y-3 rounded-md border bg-background p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="flex items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                checked={link.enabled}
                                onChange={(event) =>
                                  updateFooterLink(columnIndex, linkIndex, (current) => ({
                                    ...current,
                                    enabled: event.target.checked
                                  }))
                                }
                              />
                              启用链接
                            </label>
                            <div className="flex flex-wrap gap-2">
                              <Button type="button" variant="outline" size="sm" disabled={linkIndex === 0} onClick={() => moveFooterLink(columnIndex, linkIndex, -1)}>
                                上移
                              </Button>
                              <Button type="button" variant="outline" size="sm" disabled={linkIndex === column.links.length - 1} onClick={() => moveFooterLink(columnIndex, linkIndex, 1)}>
                                下移
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() =>
                                  updateFooterColumn(columnIndex, (current) => ({
                                    ...current,
                                    links: current.links.filter((_, index) => index !== linkIndex)
                                  }))
                                }
                              >
                                删除链接
                              </Button>
                            </div>
                          </div>
                          <div className="grid gap-3 md:grid-cols-3">
                            {footerLocales.map(([locale, label]) => (
                              <label key={locale} className="block space-y-1 text-sm">
                                <span className="font-medium">文字 {label}</span>
                                <input
                                  value={link.label[locale] ?? ""}
                                  onChange={(event) =>
                                    updateFooterLink(columnIndex, linkIndex, (current) => ({
                                      ...current,
                                      label: {
                                        ...current.label,
                                        [locale]: event.target.value
                                      }
                                    }))
                                  }
                                  className="h-9 w-full rounded-md border bg-background px-2"
                                />
                              </label>
                            ))}
                          </div>
                          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px]">
                            <label className="block space-y-1 text-sm">
                              <span className="font-medium">链接 URL</span>
                              <input
                                value={link.href}
                                onChange={(event) =>
                                  updateFooterLink(columnIndex, linkIndex, (current) => ({
                                    ...current,
                                    href: event.target.value
                                  }))
                                }
                                className="h-9 w-full rounded-md border bg-background px-2"
                                placeholder="/about-us 或 https://example.com"
                              />
                            </label>
                            <label className="flex items-end gap-2 pb-2 text-sm">
                              <input
                                type="checkbox"
                                checked={link.openInNewTab}
                                onChange={(event) =>
                                  updateFooterLink(columnIndex, linkIndex, (current) => ({
                                    ...current,
                                    openInNewTab: event.target.checked
                                  }))
                                }
                              />
                              新窗口打开
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">暂无自定义链接。</p>
                  )}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      <SettingsStatusToast status={status} />
      <Button type="submit" disabled={pending}>
        保存 Footer 设置
      </Button>
    </form>
  );
}
