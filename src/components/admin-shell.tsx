import Link from "next/link";
import { cookies } from "next/headers";
import { AdminSidebarNav } from "@/components/admin-sidebar-nav";
import { AdminSidebarScroll } from "@/components/admin-sidebar-scroll";
import { LogoutButton } from "@/components/admin/logout-button";
import { AdminUnsavedChangesProvider } from "@/components/admin/unsaved-changes-provider";
import { getAdminMenuCounts } from "@/lib/admin/admin-menu-counts";
import { adminNav } from "@/lib/admin/admin-navigation";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getSiteSettings } from "@/lib/settings/site-settings";

const sidebarOpenGroupsCookieName = "b2c_admin_sidebar_open_groups";

function parseSidebarOpenGroups(rawValue: string | undefined, validIds: Set<string>) {
  if (!rawValue) {
    return [];
  }

  let decodedValue = rawValue;
  try {
    decodedValue = decodeURIComponent(rawValue);
  } catch {
    decodedValue = rawValue;
  }

  const uniqueIds = new Set<string>();
  decodedValue.split(",").forEach((item) => {
    const id = item.trim();
    if (validIds.has(id)) {
      uniqueIds.add(id);
    }
  });

  return Array.from(uniqueIds).slice(0, validIds.size);
}

export async function AdminShell({
  title,
  description,
  actions,
  children,
  callbackUrl = "/admin"
}: {
  title: string;
  description: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  callbackUrl?: string;
}) {
  const session = await requireSuperAdmin(callbackUrl);
  const cookieStore = await cookies();
  const validSidebarGroupIds = new Set(adminNav.map((section) => section.id));
  const initialOpenSidebarGroupIds = parseSidebarOpenGroups(
    cookieStore.get(sidebarOpenGroupsCookieName)?.value,
    validSidebarGroupIds
  );
  const [settings, menuCounts] = await Promise.all([
    getSiteSettings(),
    getAdminMenuCounts()
  ]);
  const displayName = session?.user?.name || session?.user?.email || "管理员";

  return (
    <AdminUnsavedChangesProvider>
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col border-r bg-card p-4 md:flex">
        <Link href="/" className="mb-6 block shrink-0 text-lg font-semibold hover:text-primary">
          {settings.adminSiteName}
        </Link>
        <AdminSidebarScroll
          data-admin-sidebar-scroll-container="true"
          className="min-h-0 flex-1 overflow-y-auto text-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <AdminSidebarNav
            sections={adminNav}
            counts={menuCounts}
            initialOpenGroupIds={initialOpenSidebarGroupIds}
          />
        </AdminSidebarScroll>
      </aside>
      <main className="p-5 md:ml-56 md:p-8">
        <details className="mb-5 rounded-lg border bg-card md:hidden">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">后台导航</summary>
          <div className="max-h-[70vh] overflow-y-auto border-t p-3">
            <AdminSidebarNav
              sections={adminNav}
              counts={menuCounts}
              initialOpenGroupIds={initialOpenSidebarGroupIds}
              preserveScrollPosition={false}
            />
          </div>
        </details>
        <header className="mb-8 flex flex-col gap-4 border-b pb-5 md:flex-row md:items-start md:justify-between">
          <section>
            <h1 className="text-3xl font-semibold">{title}</h1>
            <p className="mt-2 text-muted-foreground">{description}</p>
          </section>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {actions}
            <span className="text-muted-foreground">{displayName}</span>
            <LogoutButton />
          </div>
        </header>
        {children}
      </main>
    </div>
    </AdminUnsavedChangesProvider>
  );
}
