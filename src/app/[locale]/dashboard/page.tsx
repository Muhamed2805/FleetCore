import { Bell, Receipt, Truck, Wrench } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { StatCard } from "@/components/dashboard/stat-card";
import { FleetCompositionChart } from "@/components/dashboard/fleet-composition-chart";
import { SpendTrendChart } from "@/components/dashboard/spend-trend-chart";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { DEFAULT_CURRENCY, formatCurrency } from "@/lib/currency";
import { getCurrentProfile } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import type { VehicleType } from "@/lib/supabase/types";

export const metadata: Metadata = { title: "Overview" };

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(date: Date) {
  return date.toLocaleDateString(undefined, { month: "short" });
}

export default async function DashboardPage() {
  const t = await getTranslations("dashboardShell");
  const supabase = await createClient();

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  const startOfMonthStr = startOfMonth.toISOString().slice(0, 10);

  const sixMonthsAgo = new Date();
  sixMonthsAgo.setDate(1);
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  const sixMonthsAgoStr = sixMonthsAgo.toISOString().slice(0, 10);

  const [
    profile,
    { data: vehicles },
    { count: openMaintenanceCount },
    { data: expensesThisMonth },
    { data: expensesLast6Months },
    { data: maintenanceLast6Months },
  ] = await Promise.all([
    getCurrentProfile(),
    supabase
      .from("vehicles")
      .select("type, registration_expiry, insurance_expiry, inspection_expiry"),
    supabase
      .from("maintenance_records")
      .select("*", { count: "exact", head: true })
      .in("status", ["scheduled", "in_progress"]),
    supabase
      .from("expenses")
      .select("amount")
      .gte("expense_date", startOfMonthStr),
    supabase
      .from("expenses")
      .select("amount, expense_date")
      .gte("expense_date", sixMonthsAgoStr),
    supabase
      .from("maintenance_records")
      .select("cost, completed_date")
      .eq("status", "completed")
      .gte("completed_date", sixMonthsAgoStr),
  ]);

  const in30Days = new Date();
  in30Days.setDate(in30Days.getDate() + 30);

  const expiringSoon = (vehicles ?? []).filter((vehicle) =>
    [
      vehicle.registration_expiry,
      vehicle.insurance_expiry,
      vehicle.inspection_expiry,
    ].some((date) => date && new Date(date) <= in30Days)
  ).length;

  const expensesThisMonthTotal = (expensesThisMonth ?? []).reduce(
    (sum, expense) => sum + expense.amount,
    0
  );

  const fleetCounts = (vehicles ?? []).reduce(
    (acc, vehicle) => {
      acc[vehicle.type] = (acc[vehicle.type] ?? 0) + 1;
      return acc;
    },
    {} as Record<VehicleType, number>
  );

  const months: { key: string; label: string; total: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - i);
    months.push({ key: monthKey(date), label: monthLabel(date), total: 0 });
  }
  const monthByKey = new Map(months.map((m) => [m.key, m]));

  for (const expense of expensesLast6Months ?? []) {
    const month = monthByKey.get(monthKey(new Date(expense.expense_date)));
    if (month) month.total += expense.amount;
  }
  for (const record of maintenanceLast6Months ?? []) {
    if (!record.completed_date || !record.cost) continue;
    const month = monthByKey.get(monthKey(new Date(record.completed_date)));
    if (month) month.total += record.cost;
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {profile?.full_name
            ? t("overview.welcomeWithName", { name: profile.full_name })
            : t("overview.welcome")}
        </h1>
        <p className="mt-1 text-muted-foreground">{t("overview.subtitle")}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={t("overview.stats.vehicles")}
          value={vehicles?.length ?? 0}
          icon={Truck}
          tone="indigo"
          hint={vehicles?.length ? undefined : t("overview.stats.noVehicles")}
        />
        <StatCard
          title={t("overview.stats.expiringSoon")}
          value={expiringSoon}
          icon={Bell}
          tone="amber"
          hint={t("overview.stats.next30Days")}
        />
        <StatCard
          title={t("overview.stats.openMaintenance")}
          value={openMaintenanceCount ?? 0}
          icon={Wrench}
          tone="sky"
          hint={openMaintenanceCount ? undefined : t("overview.stats.noOpenJobs")}
        />
        <StatCard
          title={t("overview.stats.expensesThisMonth")}
          value={formatCurrency(
            expensesThisMonthTotal,
            profile?.currency ?? DEFAULT_CURRENCY
          )}
          icon={Receipt}
          tone="emerald"
        />
      </div>

      {!vehicles?.length ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("overview.emptyState.title")}</CardTitle>
            <CardDescription>
              {t("overview.emptyState.description")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/dashboard/vehicles" className={buttonVariants()}>
              {t("overview.emptyState.cta")}
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <FleetCompositionChart counts={fleetCounts} />
          <SpendTrendChart data={months} />
        </div>
      )}
    </div>
  );
}
