import { noIndexMetadata } from "@/lib/seo/noindex";
import AccountPage from "@/app/[locale]/account/page";

export const metadata = noIndexMetadata;

export default function DefaultAccountPage() {
  return <AccountPage params={Promise.resolve({ locale: "zh" })} />;
}
