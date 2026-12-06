import BackLink from "@/app/components/BackLink";
import AccountNav from "./AccountNav";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="shell">
      <BackLink />
      <AccountNav />
      {children}
    </main>
  );
}
