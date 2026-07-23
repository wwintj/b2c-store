import type { Metadata } from "next";
import { getSiteSettings } from "@/lib/settings/site-settings";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();

  return {
    title: settings.adminSiteName,
    robots: {
      index: false,
      follow: false
    }
  };
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <div lang="zh" dir="ltr">
      {children}
    </div>
  );
}
