"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { updateSiteSettings } from "@/lib/settings/site-settings-actions";

export function SiteSettingsForm({
  frontendSiteName,
  adminSiteName
}: {
  frontendSiteName: string;
  adminSiteName: string;
}) {
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="max-w-xl space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setSaved(false);

        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          const result = await updateSiteSettings(formData);
          setSaved(result.ok);
        });
      }}
    >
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
      {saved ? <p className="text-sm text-muted-foreground">设置已保存。</p> : null}
      <Button type="submit" disabled={pending}>
        保存设置
      </Button>
    </form>
  );
}
