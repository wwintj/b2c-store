"use client";

import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { updateSiteSettings } from "@/lib/settings/site-settings-actions";
import type {
  FooterLink,
  FooterSettings,
  HeaderNavigationItem,
  HomeSeoSettings
} from "@/lib/settings/site-settings";

function linksToLines(links: FooterLink[]) {
  return links.map((link) => `${link.label}|${link.href}`).join("\n");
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
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();
  const serializedItems = useMemo(() => JSON.stringify(items), [items]);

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
            <h2 className="text-lg font-semibold">站点基础设置</h2>
            <p className="mt-1 text-sm text-muted-foreground">前台和后台显示标题。</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-2 text-sm">
              <span className="font-medium">前台网站标题</span>
              <input
                name="frontendSiteName"
                defaultValue={frontendSiteName}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">后台系统标题</span>
              <input
                name="adminSiteName"
                defaultValue={adminSiteName}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
          </div>
        </section>

        <section className="space-y-4 rounded-md border bg-card p-4">
          <div>
            <h2 className="text-lg font-semibold">产品列表设置</h2>
            <p className="mt-1 text-sm text-muted-foreground">控制前台产品列表分页数量。</p>
          </div>
          <label className="block max-w-xs space-y-2 text-sm">
            <span className="font-medium">产品列表每页显示数量</span>
            <input
              name="productsPerPage"
              type="number"
              min="3"
              max="60"
              defaultValue={productsPerPage}
              className="h-10 w-full rounded-md border bg-background px-3"
            />
            <span className="text-xs text-muted-foreground">允许范围：3 - 60，默认 9。</span>
          </label>
        </section>
      </div>

      <section className="space-y-4 rounded-md border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">首页导航设置</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            管理前台 Header 导航链接，按 sortOrder 从小到大排序。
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
                    <input
                      value={item.labelZh}
                      onChange={(event) =>
                        updateItem(index, "labelZh", event.target.value)
                      }
                      className="h-9 w-full rounded-md border bg-background px-2"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      value={item.labelEn}
                      onChange={(event) =>
                        updateItem(index, "labelEn", event.target.value)
                      }
                      className="h-9 w-full rounded-md border bg-background px-2"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      value={item.href}
                      onChange={(event) =>
                        updateItem(index, "href", event.target.value)
                      }
                      className="h-9 w-full rounded-md border bg-background px-2"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      value={item.sortOrder}
                      onChange={(event) =>
                        updateItem(index, "sortOrder", event.target.value)
                      }
                      className="h-9 w-24 rounded-md border bg-background px-2"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={(event) =>
                        updateItem(index, "enabled", event.target.checked)
                      }
                      className="h-4 w-4"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setItems((current) =>
                          current.filter((_, itemIndex) => itemIndex !== index)
                        )
                      }
                    >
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
                labelEn: "New Link",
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

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="space-y-4 rounded-md border bg-card p-4">
          <div>
            <h2 className="text-lg font-semibold">首页 SEO 设置</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              这些字段用于首页 metadata；Permalink 仅保存展示，不改变首页路由。
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-2 text-sm">
              <span className="font-medium">首页 Focus Keyword</span>
              <input
                name="homeSeoFocusKeyword"
                defaultValue={homeSeoSettings.focusKeyword}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">首页 SEO 标题</span>
              <input
                name="homeSeoTitle"
                defaultValue={homeSeoSettings.title}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">首页 Permalink</span>
              <input
                name="homeSeoPermalink"
                defaultValue={homeSeoSettings.permalink}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <label className="block space-y-2 text-sm md:col-span-2">
              <span className="font-medium">首页 Meta Description</span>
              <textarea
                name="homeSeoDescription"
                defaultValue={homeSeoSettings.description}
                className="min-h-20 w-full rounded-md border bg-background px-3 py-2"
              />
            </label>
          </div>
        </section>

        <section className="space-y-4 rounded-md border bg-card p-4">
          <div>
            <h2 className="text-lg font-semibold">页脚设置</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              链接使用每行 Label|/url 或 Label|https://example.com。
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
            <label className="block space-y-2 text-sm">
              <span className="font-medium">页脚栏目一标题</span>
              <input name="footerColumn1Title" defaultValue={footerSettings.column1Title} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">页脚栏目二标题</span>
              <input name="footerColumn2Title" defaultValue={footerSettings.column2Title} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">页脚栏目一链接</span>
              <textarea name="footerColumn1Links" defaultValue={linksToLines(footerSettings.column1Links)} className="min-h-24 w-full rounded-md border bg-background px-3 py-2 font-mono text-xs" />
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">页脚栏目二链接</span>
              <textarea name="footerColumn2Links" defaultValue={linksToLines(footerSettings.column2Links)} className="min-h-24 w-full rounded-md border bg-background px-3 py-2 font-mono text-xs" />
            </label>
            <label className="block space-y-2 text-sm md:col-span-2">
              <span className="font-medium">社交媒体链接</span>
              <textarea name="footerSocialLinks" defaultValue={linksToLines(footerSettings.socialLinks)} className="min-h-20 w-full rounded-md border bg-background px-3 py-2 font-mono text-xs" />
            </label>
          </div>
        </section>
      </div>

      {status === "saved" ? (
        <p className="text-sm text-muted-foreground">设置已保存。</p>
      ) : null}
      {status === "error" ? (
        <p className="text-sm text-destructive">保存失败，请稍后再试。</p>
      ) : null}
      <Button type="submit" disabled={pending}>
        保存设置
      </Button>
    </form>
  );
}
