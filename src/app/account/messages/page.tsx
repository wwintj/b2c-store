import { noIndexMetadata } from "@/lib/seo/noindex";
import AccountMessagesPage from "@/app/[locale]/account/messages/page";

export const metadata = noIndexMetadata;

export default function DefaultAccountMessagesPage({
  searchParams
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return <AccountMessagesPage params={Promise.resolve({ locale: "zh" })} searchParams={searchParams} />;
}
