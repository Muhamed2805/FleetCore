import { ClientMessages } from "@/components/i18n/client-messages";

// The accept form adds the team namespace to what every page gets.
export default function InviteLayout({
  children,
}: LayoutProps<"/[locale]/invite/[token]">) {
  return (
    <ClientMessages include={["common", "auth", "landing", "team"]}>
      {children}
    </ClientMessages>
  );
}
