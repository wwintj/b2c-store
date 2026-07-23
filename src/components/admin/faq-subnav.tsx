import Link from "next/link";

const links: ReadonlyArray<{
  href: string;
  label: string;
  key: "items" | "categories" | "storefront" | "seo";
  external?: boolean;
}> = [
  { href: "/admin/faqs", label: "FAQ 条目", key: "items" },
  { href: "/admin/faqs/categories", label: "FAQ 分类", key: "categories" },
  { href: "/faq", label: "查看前台 FAQ", key: "storefront", external: true },
  { href: "/admin/seo/settings#faq-seo", label: "FAQ 页面 SEO", key: "seo" }
];

export function FaqSubnav({ active }: { active: "items" | "categories" | "editor" }) {
  return (
    <nav className="flex flex-wrap gap-2 rounded-xl border bg-card p-2" aria-label="FAQ 管理导航">
      {links.map((link) => {
        const selected = link.key === active || (active === "editor" && link.key === "items");
        return (
          <Link
            key={link.key}
            href={link.href}
            target={link.external ? "_blank" : undefined}
            rel={link.external ? "noopener noreferrer" : undefined}
            className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              selected
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
