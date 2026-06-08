import { NextIntlClientProvider } from "next-intl";
import { unstable_noStore as noStore } from "next/cache";
import HomePage from "./[locale]/page";
import messages from "../../messages/en.json";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default function RootPage() {
  noStore();

  return (
    <NextIntlClientProvider locale="en" messages={messages}>
      <HomePage />
    </NextIntlClientProvider>
  );
}
