import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";

// Hands client components only the message namespaces a part of the app
// uses, instead of every namespace on every page. A nested provider
// replaces its parent's messages rather than adding to them, so each one
// lists everything its subtree needs.
export async function ClientMessages({
  include,
  exclude,
  children,
}: {
  include?: string[];
  exclude?: string[];
  children: React.ReactNode;
}) {
  const messages = await getMessages();
  const picked = Object.fromEntries(
    Object.entries(messages).filter(
      ([namespace]) =>
        (!include || include.includes(namespace)) &&
        !exclude?.includes(namespace)
    )
  );

  return (
    <NextIntlClientProvider messages={picked}>{children}</NextIntlClientProvider>
  );
}
