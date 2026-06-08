import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "后台管理 - B2C Store"
};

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
