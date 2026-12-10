"use client";

import { createContext, useCallback, useContext } from "react";

import {
  DEFAULT_CURRENCY,
  formatCurrency,
  type Currency,
} from "@/lib/currency";

const CurrencyContext = createContext<Currency>(DEFAULT_CURRENCY);

// The company's currency for every client component in the dashboard.
// Server components get it from getCurrentProfile() instead.
export function CurrencyProvider({
  currency,
  children,
}: {
  currency: Currency;
  children: React.ReactNode;
}) {
  return (
    <CurrencyContext.Provider value={currency}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}

export function useFormatCurrency() {
  const currency = useCurrency();
  return useCallback(
    (amount: number) => formatCurrency(amount, currency),
    [currency]
  );
}
