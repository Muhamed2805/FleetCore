import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { CheckRemindersButton } from "@/components/reminders/check-reminders-button";
import { ReminderSettingsForm } from "@/components/reminders/reminder-settings-form";
import { RemindersList } from "@/components/reminders/reminders-list";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { redirect } from "@/i18n/navigation";
import { getCurrentProfile } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Reminders" };

export default async function RemindersPage() {
  const t = await getTranslations("reminders");
  const supabase = await createClient();

  // Row level security limits both to the user's company and the user's
  // own notifications.
  const [profile, { data: settings }, { data: notifications }] =
    await Promise.all([
      getCurrentProfile(),
      supabase.from("reminder_settings").select("*").single(),
      supabase
        .from("notifications")
        .select(
          "*, vehicle:vehicles!notifications_vehicle_id_fkey(make, model, license_plate)"
        )
        .order("created_at", { ascending: false }),
    ]);

  if (!profile) {
    redirect({ href: "/login", locale: await getLocale() });
    return null;
  }

  const canManage = profile.role === "admin" || profile.role === "fleet_manager";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("page.title")}</h1>
          <p className="text-muted-foreground">
            {t("page.description")}
          </p>
        </div>
        {canManage ? <CheckRemindersButton /> : null}
      </div>

      {profile.role === "admin" && settings ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              {t("settings.title")}
            </CardTitle>
            <CardDescription>
              {t("settings.description")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ReminderSettingsForm
              thresholdsDays={settings.thresholds_days}
              emailEnabled={settings.email_enabled}
            />
          </CardContent>
        </Card>
      ) : null}

      <RemindersList notifications={notifications ?? []} />
    </div>
  );
}
