"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { isCurrency } from "@/lib/currency";
import { getCurrentProfile } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";

// Same rule as the profiles_full_name_check and companies_name_check
// constraints in the database.
const nameSchema = z.string().trim().min(1).max(100);

// The dashboard header shows both names (company name, user menu), so the
// whole dashboard layout is refreshed, not only the Settings page.
function refreshDashboard() {
  revalidatePath("/[locale]/dashboard", "layout");
}

export async function updateProfileName(fullName: string) {
  const t = await getTranslations("settings");
  const profile = await getCurrentProfile();
  if (!profile) return { error: t("errors.notSignedIn") };

  const parsed = nameSchema.safeParse(fullName);
  if (!parsed.success) return { error: t("errors.invalidName") };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data })
    .eq("id", profile.id)
    .select("id");
  if (error || !data?.length) return { error: t("errors.generic") };

  refreshDashboard();
  return { success: true };
}

// Server actions are reachable by direct POST, so the role is checked here
// too; RLS and the column grant enforce the same rule in the database.
export async function updateCompanyName(name: string) {
  const t = await getTranslations("settings");
  const profile = await getCurrentProfile();
  if (!profile) return { error: t("errors.notSignedIn") };
  if (profile.role !== "admin") return { error: t("errors.notAllowed") };

  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return { error: t("errors.invalidCompanyName") };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("companies")
    .update({ name: parsed.data })
    .eq("id", profile.company_id)
    .select("id");
  if (error || !data?.length) return { error: t("errors.generic") };

  refreshDashboard();
  return { success: true };
}

// Every amount in the dashboard is shown in this currency, so the whole
// layout is refreshed. Admins only, like the company name; the
// companies_currency_check constraint holds the same list.
export async function updateCompanyCurrency(currency: string) {
  const t = await getTranslations("settings");
  const profile = await getCurrentProfile();
  if (!profile) return { error: t("errors.notSignedIn") };
  if (profile.role !== "admin") return { error: t("errors.notAllowedCurrency") };
  if (!isCurrency(currency)) return { error: t("errors.generic") };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("companies")
    .update({ currency })
    .eq("id", profile.company_id)
    .select("id");
  if (error || !data?.length) return { error: t("errors.generic") };

  refreshDashboard();
  return { success: true };
}
