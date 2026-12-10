-- Each company picks the currency its amounts are in. Amounts are stored as
-- plain numbers, so changing it only changes how they are shown, never the
-- values themselves. EUR suits most of the markets the app is translated
-- for; companies elsewhere change it in Settings.

alter table public.companies
  add column currency text not null default 'EUR'
  constraint companies_currency_check
    check (currency in ('EUR', 'BAM', 'RSD', 'SEK', 'NOK', 'DKK', 'CHF', 'GBP', 'USD'));

-- Admins already update the name through this column grant (RLS limits it
-- to admins of the company); the currency is edited the same way.
grant update (name, currency) on public.companies to authenticated;
