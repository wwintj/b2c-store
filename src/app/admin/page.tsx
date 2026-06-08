import { AdminShell } from "@/components/admin-shell";

export default function AdminHomePage() {
  return (
    <AdminShell title="后台首页" description="管理商品、分类、系统设置和后续订单能力。">
      <div className="grid gap-4 md:grid-cols-3">
        {["商品管理", "分类管理", "系统设置"].map((item) => (
          <div key={item} className="rounded-md border bg-card p-4 text-sm">
            {item}占位
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
