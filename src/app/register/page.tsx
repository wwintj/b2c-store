import { noIndexMetadata } from "@/lib/seo/noindex";
import RegisterPage from "@/app/[locale]/register/page";

export const metadata = noIndexMetadata;

export default function DefaultRegisterPage() {
  return <RegisterPage params={Promise.resolve({ locale: "zh" })} />;
}
