import { noIndexMetadata } from "@/lib/seo/noindex";
import NewAccountMessagePage from "@/app/[locale]/account/messages/new/page";

export const metadata = noIndexMetadata;

export default function DefaultNewAccountMessagePage() {
  return <NewAccountMessagePage params={Promise.resolve({ locale: "zh" })} />;
}
