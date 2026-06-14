import AccountPage from "@/app/[locale]/account/page";

export default function DefaultAccountPage() {
  return <AccountPage params={Promise.resolve({ locale: "zh" })} />;
}
