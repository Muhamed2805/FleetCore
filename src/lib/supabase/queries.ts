import { cache } from "react";

import { toCurrency } from "@/lib/currency";
import { createClient } from "@/lib/supabase/server";

// The profile and its company (name, currency) in one round trip. Cached per request,
// so the layout and the page share it.
export const getCurrentProfile = cache(async function getCurrentProfile() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "id, full_name, role, company_id, company:companies!profiles_company_id_fkey(name, currency)"
    )
    .eq("id", user.id)
    .single();

  if (!profile) {
    return null;
  }

  const { company, ...rest } = profile;
  return {
    ...rest,
    email: user.email,
    companyName: company?.name ?? null,
    currency: toCurrency(company?.currency),
  };
});

// Row level security limits notifications to the signed-in recipient, so
// this needs no user lookup of its own and can run alongside
// getCurrentProfile().
export async function getNotificationsSummary() {
  const supabase = await createClient();

  const [{ data: notifications }, { count: unreadCount }] = await Promise.all([
    supabase
      .from("notifications")
      .select(
        "*, vehicle:vehicles!notifications_vehicle_id_fkey(make, model, license_plate)"
      )
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("is_read", false),
  ]);

  return {
    notifications: notifications ?? [],
    unreadCount: unreadCount ?? 0,
  };
}
