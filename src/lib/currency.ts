// Currencies a company can choose in Settings. Keep in sync with the
// companies_currency_check constraint in the database.
export const CURRENCIES = [
  "EUR",
  "BAM",
  "RSD",
  "SEK",
  "NOK",
  "DKK",
  "CHF",
  "GBP",
  "USD",
] as const;

export type Currency = (typeof CURRENCIES)[number];

export const DEFAULT_CURRENCY: Currency = "EUR";

export function isCurrency(value: string): value is Currency {
  return (CURRENCIES as readonly string[]).includes(value);
}

// The column is plain text in the generated types; anything unexpected
// falls back to the default rather than breaking Intl.NumberFormat.
export function toCurrency(value: string | null | undefined): Currency {
  return value && isCurrency(value) ? value : DEFAULT_CURRENCY;
}

export function formatCurrency(amount: number, currency: Currency) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(amount);
}
