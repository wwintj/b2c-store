"use client";

import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { updateSiteSettings } from "@/lib/settings/site-settings-actions";
import type {
  FooterColumn,
  FooterColumnType,
  FooterConfigLink,
  FooterLink,
  FooterLocalizedText,
  FooterSettings,
  HeaderNavigationItem,
  HomeSeoSettings
} from "@/lib/settings/site-settings";

function linksToLines(links: FooterLink[]) {
  return links.map((link) => `${link.label}|${link.href}`).join("\n");
}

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

export function SiteSettingsForm({
  frontendSiteName,
  adminSiteName,
  headerNavigationItems,
  productsPerPage,
  homeSeoSettings,
  footerSettings
}: {
  frontendSiteName: string;
  adminSiteName: string;
  headerNavigationItems: HeaderNavigationItem[];
  productsPerPage: number;
  homeSeoSettings: HomeSeoSettings;
  footerSettings: FooterSettings;
}) {
  const [items, setItems] = useState(headerNavigationItems);
  const [footerColumns, setFooterColumns] = useState(footerSettings.footerConfig.columns);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();
  const serializedItems = useMemo(() => JSON.stringify(items), [items]);
  const serializedFooterConfig = useMemo(
    () => JSON.stringify({ columns: normalizeFooterColumnsForSave(footerColumns) }),
    [footerColumns]
  );

  function updateItem(
    index: number,
    field: keyof HeaderNavigationItem,
    value: string | boolean
  ) {
    setItems((current) =>
      current.map((item, itemIndex) => {
        if (itemIndex !== index) {
          return item;
        }

        return {
          ...item,
          [field]: field === "sortOrder" ? Number(value) || 0 : value
        };
      })
    );
  }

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
        formData.set("headerNavigationItems", serializedItems);
        formData.set("footerConfig", serializedFooterConfig);
        startTransition(async () => {
          try {
            const result = await updateSiteSettings(formData);
            setStatus(result.ok ? "saved" : "error");
          } catch {
            setStatus("error");
          }
        });
      }}
    >
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="space-y-4 rounded-md border bg-card p-4">
          <div>
            <h2 className="text-lg font-semibold">站點基礎設定</h2>
            <p className="mt-1 text-sm text-muted-foreground">設定前台與後台顯示標題。</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-2 text-sm">
              <span className="font-medium">前台網站標題</span>
              <input name="frontendSiteName" defaultValue={frontendSiteName} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">後台系統標題</span>
              <input name="adminSiteName" defaultValue={adminSiteName} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
          </div>
        </section>

        <section className="space-y-4 rounded-md border bg-card p-4">
          <div>
            <h2 className="text-lg font-semibold">產品列表設定</h2>
            <p className="mt-1 text-sm text-muted-foreground">控制前台產品列表每頁顯示數量。</p>
          </div>
          <label className="block max-w-xs space-y-2 text-sm">
            <span className="font-medium">產品列表每頁顯示數量</span>
            <input name="productsPerPage" type="number" min="3" max="60" defaultValue={productsPerPage} className="h-10 w-full rounded-md border bg-background px-3" />
            <span className="text-xs text-muted-foreground">允許範圍：3 - 60，預設 9。</span>
          </label>
        </section>
      </div>

      <section className="space-y-4 rounded-md border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">首頁導航設定</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            管理前台 Header 導航連結，依 sortOrder 由小到大排序。
          </p>
        </div>
        <input type="hidden" name="headerNavigationItems" value={serializedItems} />
        <div className="overflow-x-auto rounded-md border">
          <table className="min-w-[840px] w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-3 py-2 font-medium">中文標籤</th>
                <th className="px-3 py-2 font-medium">英文標籤</th>
                <th className="px-3 py-2 font-medium">連結</th>
                <th className="px-3 py-2 font-medium">排序</th>
                <th className="px-3 py-2 font-medium">啟用</th>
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
                      刪除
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
                labelZh: "新導航",
                labelEn: "新導航",
                href: "/",
                enabled: true,
                sortOrder: (current.length + 1) * 10
              }
            ])
          }
        >
          新增導航
        </Button>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="space-y-4 rounded-md border bg-card p-4">
          <div>
            <h2 className="text-lg font-semibold">首頁 SEO 設定</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              這些欄位用於首頁 metadata；Permalink 目前只保存展示，不改變首頁路由。
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-2 text-sm">
              <span className="font-medium">首頁 Focus Keyword</span>
              <input name="homeSeoFocusKeyword" defaultValue={homeSeoSettings.focusKeyword} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">首頁 SEO 標題</span>
              <input name="homeSeoTitle" defaultValue={homeSeoSettings.title} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">首頁 Permalink</span>
              <input name="homeSeoPermalink" defaultValue={homeSeoSettings.permalink} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="block space-y-2 text-sm md:col-span-2">
              <span className="font-medium">首頁 Meta Description</span>
              <textarea name="homeSeoDescription" defaultValue={homeSeoSettings.description} className="min-h-20 w-full rounded-md border bg-background px-3 py-2" />
            </label>
          </div>
        </section>

        <section className="space-y-4 rounded-md border bg-card p-4 xl:col-span-2">
          <div>
            <h2 className="text-lg font-semibold">頁腳設定</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              管理前台 Footer 公司信息、栏目、链接和排序。内部链接会在前台自动适配当前语言路径。
            </p>
          </div>
          <input type="hidden" name="footerConfig" value={serializedFooterConfig} />
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-2 text-sm">
              <span className="font-medium">頁腳公司名稱</span>
              <input name="footerCompanyName" defaultValue={footerSettings.companyName} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">聯絡信箱</span>
              <input name="footerContactEmail" defaultValue={footerSettings.contactEmail} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">聯絡電話</span>
              <input name="footerPhone" defaultValue={footerSettings.phone} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">聯絡地址</span>
              <input name="footerAddress" defaultValue={footerSettings.address} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="block space-y-2 text-sm md:col-span-2">
              <span className="font-medium">頁腳簡介</span>
              <textarea name="footerDescription" defaultValue={footerSettings.description} className="min-h-20 w-full rounded-md border bg-background px-3 py-2" />
            </label>
            <label className="block space-y-2 text-sm md:col-span-2">
              <span className="font-medium">版權文字</span>
              <input name="footerCopyright" defaultValue={footerSettings.copyright} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="block space-y-2 text-sm md:col-span-2">
              <span className="font-medium">社群媒體連結</span>
              <textarea name="footerSocialLinks" defaultValue={linksToLines(footerSettings.socialLinks)} className="min-h-20 w-full rounded-md border bg-background px-3 py-2 font-mono text-xs" />
              <span className="text-xs text-muted-foreground">旧版兼容字段：每行 Label|https://example.com，仅 companyInfo 栏目启用社群时显示。</span>
            </label>
          </div>
          <div className="space-y-4 rounded-md border bg-muted/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold">页脚栏目管理</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  一级栏目可启用 / 隐藏、上移 / 下移；自定义链接栏目可维护多语言链接。
                </p>
              </div>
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
          </div>
        </section>
      </div>

      {status === "saved" ? (
        <div className="fixed right-5 top-5 z-50 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 shadow-lg">
          設定已儲存。
        </div>
      ) : null}
      {status === "error" ? (
        <div className="fixed right-5 top-5 z-50 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive shadow-lg">
          儲存失敗，請稍後再試。
        </div>
      ) : null}
      <Button type="submit" disabled={pending}>
        儲存設定
      </Button>
    </form>
  );
}
