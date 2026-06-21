import { UnsubscribeContent } from "@/components/storefront/unsubscribe-content";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return <UnsubscribeContent locale="zh" token={token} />;
}
