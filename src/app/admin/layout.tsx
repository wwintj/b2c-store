import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "后台管理 - B2C Store"
};

export default async function AdminLayout({
  children
}: {
  children: React.ReactNode;
}) {
  await requireSuperAdmin();

  return (
    <div lang="zh" dir="ltr">
      {children}
    </div>
  );
}
