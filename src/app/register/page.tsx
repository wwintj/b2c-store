import RegisterPage from "@/app/[locale]/register/page";

export default function DefaultRegisterPage() {
  return <RegisterPage params={Promise.resolve({ locale: "zh" })} />;
}
