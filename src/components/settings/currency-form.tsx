"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type FormEvent } from "react";

import { updateCompanyCurrency } from "@/app/[locale]/dashboard/settings/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CURRENCIES, type Currency } from "@/lib/currency";

// The company's currency (company card, admins only).
export function CurrencyForm({ initialValue }: { initialValue: Currency }) {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const [value, setValue] = useState<Currency>(initialValue);
  const [saved, setSaved] = useState<Currency>(initialValue);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  // Currency names come from the browser in the user's language, so they
  // need no translations of their own.
  const labels = useMemo(() => {
    const names = new Intl.DisplayNames([locale], { type: "currency" });
    return Object.fromEntries(
      CURRENCIES.map((code) => [code, `${names.of(code) ?? code} (${code})`])
    ) as Record<Currency, string>;
  }, [locale]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setStatus("saving");
    setError(null);

    const result = await updateCompanyCurrency(value);

    if (result.error) {
      setStatus("idle");
      setError(result.error);
      return;
    }

    setSaved(value);
    setStatus("saved");
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label>{t("currency.label")}</Label>
        <Select
          value={value}
          onValueChange={(next) => {
            if (next) setValue(next as Currency);
            setStatus("idle");
          }}
        >
          <SelectTrigger className="w-full max-w-sm">
            <SelectValue>
              {(code: Currency | null) => (code ? labels[code] : null)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {CURRENCIES.map((code) => (
              <SelectItem key={code} value={code}>
                {labels[code]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">{t("currency.hint")}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          disabled={status === "saving" || value === saved}
        >
          {status === "saving"
            ? tCommon("actions.saving")
            : tCommon("actions.saveChanges")}
        </Button>
        {status === "saved" ? (
          <span className="text-sm text-muted-foreground">{t("saved")}</span>
        ) : null}
        {error ? <span className="text-sm text-destructive">{error}</span> : null}
      </div>
    </form>
  );
}
