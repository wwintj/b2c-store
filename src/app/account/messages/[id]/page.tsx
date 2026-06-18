import { noIndexMetadata } from "@/lib/seo/noindex";
import AccountMessageDetailPage from "@/app/[locale]/account/messages/[id]/page";

export const metadata = noIndexMetadata;

export default async function DefaultAccountMessageDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AccountMessageDetailPage params={Promise.resolve({ locale: "zh", id })} />;
}
