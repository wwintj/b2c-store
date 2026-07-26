import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { CopyGoogleCallbackButton } from "@/components/admin/copy-google-callback-button";
import { Button } from "@/components/ui/button";
import { getGoogleOAuthAdminStatus } from "@/lib/auth/google-config";
import { requireSuperAdmin } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const statusLabels = {
  ready: "配置正常",
  disabled: "当前未启用",
  missing_variables: "缺少必要变量",
  placeholder: "仍为占位值",
  invalid_client_id: "Client ID 格式异常",
  invalid_client_secret: "Client Secret 格式异常"
} as const;

function StatusBadge({
  ready,
  children
}: {
  ready: boolean;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${
        ready
          ? "border-green-200 bg-green-50 text-green-700"
          : "border-amber-200 bg-amber-50 text-amber-800"
      }`}
    >
      {children}
    </span>
  );
}

export default async function AdminAuthenticationSettingsPage() {
  await requireSuperAdmin("/admin/settings/authentication");
  const status = getGoogleOAuthAdminStatus();
  const ready = status.status === "ready";

  return (
    <AdminShell
      title="登录与注册"
      description="只读查看当前站点的客户登录方式与 Google OAuth 部署状态。"
      callbackUrl="/admin/settings/authentication"
    >
      <section className="space-y-6 rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold">Google 登录</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              凭据由服务器运维配置管理，本页面不会读取或修改完整 Secret。
            </p>
          </div>
          <StatusBadge ready={ready}>{statusLabels[status.status]}</StatusBadge>
        </div>

        <dl className="grid gap-4 text-sm md:grid-cols-2">
          <div className="rounded-lg border bg-background p-4">
            <dt className="text-muted-foreground">Google 登录状态</dt>
            <dd className="mt-2 font-medium">{status.enabled ? "已启用" : "未启用"}</dd>
          </div>
          <div className="rounded-lg border bg-background p-4">
            <dt className="text-muted-foreground">Client ID</dt>
            <dd className="mt-2 break-all font-medium">
              {status.clientIdConfigured ? status.maskedClientId : "未配置"}
            </dd>
          </div>
          <div className="rounded-lg border bg-background p-4">
            <dt className="text-muted-foreground">Client Secret</dt>
            <dd className="mt-2 font-medium">
              {status.clientSecretConfigured ? "已配置" : "未配置"}
            </dd>
          </div>
          <div className="rounded-lg border bg-background p-4">
            <dt className="text-muted-foreground">当前域名</dt>
            <dd className="mt-2 break-all font-medium">{status.domain}</dd>
          </div>
          <div className="rounded-lg border bg-background p-4 md:col-span-2">
            <dt className="text-muted-foreground">Authorized JavaScript origin</dt>
            <dd className="mt-2 break-all font-mono text-xs">{status.authorizedOrigin}</dd>
          </div>
          <div className="rounded-lg border bg-background p-4 md:col-span-2">
            <dt className="text-muted-foreground">Authorized redirect URI</dt>
            <dd className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <code className="break-all text-xs">{status.callbackUri}</code>
              <CopyGoogleCallbackButton callbackUri={status.callbackUri} />
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/login">打开前台登录页</Link>
          </Button>
        </div>
      </section>
    </AdminShell>
  );
}
