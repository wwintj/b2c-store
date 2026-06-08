import { NextIntlClientProvider } from "next-intl";
import HomePage from "./[locale]/page";
import messages from "../../messages/en.json";

export default function RootPage() {
  return (
    <NextIntlClientProvider locale="en" messages={messages}>
      <HomePage />
    </NextIntlClientProvider>
  );
}
