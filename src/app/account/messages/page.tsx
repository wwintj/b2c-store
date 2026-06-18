import { noIndexMetadata } from "@/lib/seo/noindex";
import AccountMessagesPage from "@/app/[locale]/account/messages/page";

export const metadata = noIndexMetadata;

export default function DefaultAccountMessagesPage() {
  return <AccountMessagesPage params={Promise.resolve({ locale: "zh" })} />;
}
