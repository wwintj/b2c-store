import Link from "next/link";
import { auth } from "@/auth";
import { LogoutButton } from "@/components/admin/logout-button";

const adminNav = [
  { href: "/admin", label: "首页" },
  { href: "/admin/products", label: "商品" },
  { href: "/admin/categories", label: "分类" },
  { href: "/admin/settings", label: "设置" },
  { href: "/admin/change-password", label: "修改密码" }
];

export async function AdminShell({
  title,
  description,
  children
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  const session = await auth();
  const displayName = session?.user?.name || session?.user?.email || "管理员";

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-56 border-r bg-card p-4 md:block">
        <div className="mb-6 text-lg font-semibold">B2C 后台</div>
        <nav className="space-y-1 text-sm">
          {adminNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block rounded-md px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="p-5 md:ml-56 md:p-8">
        <header className="mb-8 flex flex-col gap-4 border-b pb-5 md:flex-row md:items-start md:justify-between">
          <section>
            <h1 className="text-3xl font-semibold">{title}</h1>
            <p className="mt-2 text-muted-foreground">{description}</p>
          </section>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">{displayName}</span>
            <LogoutButton />
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
