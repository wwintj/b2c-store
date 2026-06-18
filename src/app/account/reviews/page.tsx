import { noIndexMetadata } from "@/lib/seo/noindex";
import AccountReviewsPage from "@/app/[locale]/account/reviews/page";

export const metadata = noIndexMetadata;

export default function DefaultAccountReviewsPage() {
  return <AccountReviewsPage params={Promise.resolve({ locale: "zh" })} />;
}
