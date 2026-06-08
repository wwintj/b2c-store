import Link from "next/link";

const adminNav = [
  { href: "/admin", label: "首页" },
  { href: "/admin/products", label: "商品" },
  { href: "/admin/categories", label: "分类" },
  { href: "/admin/settings", label: "设置" }
];

export function AdminShell({
  title,
  description,
  children
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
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
        <section className="mb-8">
          <h1 className="text-3xl font-semibold">{title}</h1>
          <p className="mt-2 text-muted-foreground">{description}</p>
        </section>
        {children}
      </main>
    </div>
  );
}
