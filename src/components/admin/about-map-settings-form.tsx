"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  updateAboutMapSettings
} from "@/lib/settings/about-settings-actions";
import type { AboutMapSettings } from "@/lib/settings/about-settings";

export function AboutMapSettingsForm({
  settings
}: {
  settings: AboutMapSettings;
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
            const result = await updateAboutMapSettings(formData);
            setToast({ id: Date.now(), type: result.ok ? "success" : "error", message: result.ok ? "关于我们地图设置已保存。" : "保存失败，请稍后再试。" });
          } catch {
            setToast({ id: Date.now(), type: "error", message: "保存失败，请稍后再试。" });
          }
        });
      }}
    >
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      <section className="space-y-4 rounded-md border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">关于我们地图设置</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            控制前台关于我们页面是否显示地图模块，以及使用哪一种地图服务商与链接。
          </p>
        </div>

        <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
          <input
            type="checkbox"
            name="enabled"
            value="true"
            defaultChecked={settings.enabled}
            className="mt-1 h-4 w-4"
          />
          <span className="space-y-1">
            <span className="block font-medium">显示地图</span>
            <span className="block text-muted-foreground">
              开启后，前台关于我们页面会根据下方设置显示地图模块与打开地图按钮。
            </span>
          </span>
        </label>
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <div className="space-y-4 rounded-md border bg-card p-4">
          <label className="block space-y-2 text-sm">
            <span className="font-medium">地图服务商</span>
            <select
              name="provider"
              defaultValue={settings.provider}
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              <option value="google">Google Maps</option>
              <option value="amap">高德地图</option>
              <option value="baidu">百度地图</option>
              <option value="custom">自定义地图链接 / 嵌入地址</option>
            </select>
          </label>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">地图标题</span>
            <input
              name="title"
              defaultValue={settings.title}
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">地图说明</span>
            <textarea
              name="description"
              defaultValue={settings.description}
              rows={4}
              className="w-full rounded-md border bg-background px-3 py-2"
            />
          </label>
        </div>

        <div className="space-y-4 rounded-md border bg-card p-4">
          <div className="rounded-md border border-blue-200 bg-blue-50/70 p-3 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100">
            地图定位地址统一读取“站点配置 → 联系方式”。此处只管理地图提供商和链接。
          </div>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">导航链接</span>
            <input
              name="navigationUrl"
              defaultValue={settings.navigationUrl}
              placeholder="可选，自定义打开地图 / 导航用 URL"
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">地图嵌入链接</span>
            <input
              name="embedUrl"
              defaultValue={settings.embedUrl}
              placeholder="可选，自定义 iframe src"
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>
        </div>
      </section>

      <Button type="submit" disabled={pending}>
        {pending ? "保存中..." : "保存地图设置"}
      </Button>
    </form>
  );
}
