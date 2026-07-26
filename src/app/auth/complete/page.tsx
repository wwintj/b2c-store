import { noIndexMetadata } from "@/lib/seo/noindex";
import LocalizedOAuthCompletePage from "@/app/[locale]/auth/complete/page";

export const metadata = noIndexMetadata;

export default function DefaultOAuthCompletePage({
  searchParams
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  return (
    <LocalizedOAuthCompletePage
      params={Promise.resolve({ locale: "zh" })}
      searchParams={searchParams}
    />
  );
}
