import { noIndexMetadata } from "@/lib/seo/noindex";
import EditProductReviewPage from "@/app/[locale]/account/reviews/[id]/edit/page";

export const metadata = noIndexMetadata;

export default async function DefaultEditProductReviewPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EditProductReviewPage params={Promise.resolve({ locale: "zh", id })} />;
}
