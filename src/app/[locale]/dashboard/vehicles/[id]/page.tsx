import { ArrowLeft, Pencil, Plus } from "lucide-react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import { Link, redirect } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DamageReportFormDialog } from "@/components/damage-reports/damage-report-form-dialog";
import { FuelEntryFormDialog } from "@/components/fuel/fuel-entry-form-dialog";
import { DeleteVehicleDialog } from "@/components/vehicles/delete-vehicle-dialog";
import { ExpiryBadge } from "@/components/vehicles/expiry-badge";
import { VehicleDocuments } from "@/components/vehicles/vehicle-documents";
import { VehicleFormDialog } from "@/components/vehicles/vehicle-form-dialog";
import {
  damageSeverityBadgeVariant,
  damageSeverityLabels,
  damageStatusBadgeVariant,
  damageStatusLabels,
} from "@/lib/damage-reports";
import { formatCurrency } from "@/lib/currency";
import {
  computeConsumption,
  formatConsumption,
  formatKm,
  formatLiters,
  getOdometerReadings,
} from "@/lib/fuel";
import {
  getMaintenanceStatusLabels,
  maintenanceStatusBadgeVariant,
} from "@/lib/maintenance";
import { DOCUMENTS_BUCKET } from "@/lib/storage";
import { getCurrentProfile } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import {
  formatDate,
  getVehicleStatusLabels,
  getVehicleTypeLabels,
  vehicleStatusBadgeVariant,
} from "@/lib/vehicles";

export default async function VehicleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [t, tCommon, tMaintenance, tFuel] = await Promise.all([
    getTranslations("vehicles"),
    getTranslations("common"),
    getTranslations("maintenance"),
    getTranslations("fuel"),
  ]);
  const vehicleTypeLabels = getVehicleTypeLabels(t);
  const vehicleStatusLabels = getVehicleStatusLabels(t);
  const maintenanceStatusLabels = getMaintenanceStatusLabels(tMaintenance);
  const supabase = await createClient();

  const [
    profile,
    { data: vehicle },
    { data: documents },
    { data: drivers },
    { data: maintenanceRecords },
    { data: damageReports },
    { data: fuelEntries },
  ] = await Promise.all([
    getCurrentProfile(),
    supabase.from("vehicles").select("*").eq("id", id).single(),
    supabase
      .from("vehicle_documents")
      .select("*")
      .eq("vehicle_id", id)
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name").eq("role", "driver"),
    supabase
      .from("maintenance_records")
      .select("*")
      .eq("vehicle_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("damage_reports")
      .select("*")
      .eq("vehicle_id", id)
      .order("reported_at", { ascending: false }),
    supabase
      .from("fuel_entries")
      .select("*")
      .eq("vehicle_id", id)
      .order("filled_on", { ascending: false })
      .order("odometer", { ascending: false }),
  ]);

  if (!profile) {
    redirect({ href: "/login", locale: await getLocale() });
    return null;
  }

  if (!vehicle) {
    notFound();
  }

  const documentPaths = (documents ?? []).map((doc) => doc.file_path);
  const { data: signedUrls } =
    documentPaths.length > 0
      ? await supabase.storage
          .from(DOCUMENTS_BUCKET)
          .createSignedUrls(documentPaths, 3600)
      : { data: [] as { path: string | null; signedUrl: string }[] };

  const urlByPath = new Map(
    (signedUrls ?? []).map((entry) => [entry.path, entry.signedUrl])
  );
  const documentsWithUrl = (documents ?? []).map((doc) => ({
    ...doc,
    url: urlByPath.get(doc.file_path) ?? null,
  }));

  const canManage = profile.role === "admin" || profile.role === "fleet_manager";
  // Mirrors the insert policy on fuel_entries.
  const canLogFuel = canManage || vehicle.assigned_driver_id === profile.id;
  const fuelConsumption = computeConsumption(fuelEntries ?? []);
  const odometerReadings = getOdometerReadings(
    fuelEntries ?? [],
    maintenanceRecords ?? []
  ).slice(0, 8);
  const driver = vehicle.assigned_driver_id
    ? (drivers ?? []).find((d) => d.id === vehicle.assigned_driver_id)
    : null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/dashboard/vehicles"
          className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2" })}
        >
          <ArrowLeft className="size-4" />
          {t("detail.back")}
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight break-words">
              {vehicle.make} {vehicle.model}
            </h1>
            <Badge variant={vehicleStatusBadgeVariant[vehicle.status]}>
              {vehicleStatusLabels[vehicle.status]}
            </Badge>
          </div>
          <p className="text-muted-foreground">
            {vehicle.license_plate} · {vehicleTypeLabels[vehicle.type]}
          </p>
        </div>
        {canManage ? (
          <div className="flex items-center gap-2">
            <VehicleFormDialog
              companyId={profile.company_id}
              drivers={drivers ?? []}
              vehicle={vehicle}
              trigger={
                <Button variant="outline">
                  <Pencil className="size-4" />
                  {tCommon("actions.edit")}
                </Button>
              }
            />
            <DeleteVehicleDialog
              vehicleId={vehicle.id}
              redirectTo="/dashboard/vehicles"
              vehicleLabel={`${vehicle.make} ${vehicle.model}`}
              trigger={
                <Button variant="outline">{tCommon("actions.delete")}</Button>
              }
            />
          </div>
        ) : null}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              {t("detail.details.title")}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-y-3 text-sm">
            <span className="text-muted-foreground">
              {t("detail.details.year")}
            </span>
            <span>{vehicle.year ?? "—"}</span>
            <span className="text-muted-foreground">
              {t("detail.details.vin")}
            </span>
            <span>{vehicle.vin ?? "—"}</span>
            <span className="text-muted-foreground">
              {t("detail.details.odometer")}
            </span>
            <span>
              {vehicle.odometer
                ? t("detail.details.odometerValue", {
                    value: vehicle.odometer,
                  })
                : "—"}
            </span>
            <span className="text-muted-foreground">
              {t("detail.details.assignedDriver")}
            </span>
            <span>{driver?.full_name ?? t("detail.details.unassigned")}</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              {t("detail.expiration.title")}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-y-3 text-sm">
            <span className="text-muted-foreground">
              {t("detail.expiration.registration")}
            </span>
            <ExpiryBadge date={vehicle.registration_expiry} />
            <span className="text-muted-foreground">
              {t("detail.expiration.insurance")}
            </span>
            <ExpiryBadge date={vehicle.insurance_expiry} />
            <span className="text-muted-foreground">
              {t("detail.expiration.inspection")}
            </span>
            <ExpiryBadge date={vehicle.inspection_expiry} />
          </CardContent>
        </Card>
      </div>

      {vehicle.notes ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              {t("detail.notes.title")}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm whitespace-pre-wrap">
            {vehicle.notes}
          </CardContent>
        </Card>
      ) : null}

      <VehicleDocuments
        vehicle={vehicle}
        companyId={profile.company_id}
        uploadedBy={profile.id}
        documents={documentsWithUrl}
        canManage={canManage}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-sm text-muted-foreground">
              {tFuel("vehicleCard.title")}
            </CardTitle>
            <div className="flex items-center gap-2">
              {canLogFuel ? (
                <FuelEntryFormDialog
                  companyId={profile.company_id}
                  createdBy={profile.id}
                  vehicles={[
                    {
                      id: vehicle.id,
                      make: vehicle.make,
                      model: vehicle.model,
                      license_plate: vehicle.license_plate,
                      odometer: vehicle.odometer,
                    },
                  ]}
                  defaultVehicleId={vehicle.id}
                  trigger={
                    <Button variant="ghost" size="sm">
                      <Plus className="size-4" />
                      {tFuel("vehicleCard.logButton")}
                    </Button>
                  }
                />
              ) : null}
              <Link
                href={{
                  pathname: "/dashboard/fuel",
                  query: { vehicle: vehicle.id },
                }}
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                {tFuel("vehicleCard.viewAll")}
              </Link>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {!fuelEntries?.length ? (
              <p className="text-sm text-muted-foreground">
                {tFuel("vehicleCard.empty")}
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-y-1 text-sm">
                  <span className="text-muted-foreground">
                    {tFuel("vehicleCard.averageConsumption")}
                  </span>
                  <span className="font-medium tabular-nums">
                    {fuelConsumption.average != null
                      ? formatConsumption(fuelConsumption.average)
                      : tFuel("vehicleCard.noConsumption")}
                  </span>
                  <span className="text-muted-foreground">
                    {tFuel("vehicleCard.lastFillUp")}
                  </span>
                  <span>{formatDate(fuelEntries[0].filled_on)}</span>
                </div>
                <ul className="flex flex-col divide-y">
                  {fuelEntries.slice(0, 5).map((entry) => {
                    const consumption = fuelConsumption.byEntry.get(entry.id);
                    return (
                      <li
                        key={entry.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="flex flex-col">
                          <span className="text-sm font-medium">
                            {formatDate(entry.filled_on)}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatKm(entry.odometer)} · {formatLiters(entry.liters)}
                            {consumption != null
                              ? ` · ${formatConsumption(consumption)}`
                              : ""}
                          </span>
                        </div>
                        <span className="text-sm font-medium tabular-nums">
                          {formatCurrency(entry.total_cost, profile.currency)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">
              {tFuel("odometer.title")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {odometerReadings.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {tFuel("odometer.empty")}
              </p>
            ) : (
              <ul className="flex flex-col divide-y">
                {odometerReadings.map((reading) => (
                  <li
                    key={`${reading.source}-${reading.id}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex flex-col">
                      <span className="text-sm font-medium tabular-nums">
                        {formatKm(reading.odometer)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDate(reading.date)}
                      </span>
                    </div>
                    <Badge variant="outline">
                      {tFuel(`odometer.sources.${reading.source}`)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm text-muted-foreground">
            {t("detail.maintenance.title")}
          </CardTitle>
          <Link
            href="/dashboard/maintenance"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            {tCommon("actions.viewAll")}
          </Link>
        </CardHeader>
        <CardContent>
          {!maintenanceRecords?.length ? (
            <p className="text-sm text-muted-foreground">
              {t("detail.maintenance.empty")}
            </p>
          ) : (
            <ul className="flex flex-col divide-y">
              {maintenanceRecords.map((record) => (
                <li
                  key={record.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">{record.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(record.completed_date ?? record.scheduled_date)}
                      {record.cost != null
                        ? ` · ${formatCurrency(record.cost, profile.currency)}`
                        : ""}
                    </span>
                  </div>
                  <Badge variant={maintenanceStatusBadgeVariant[record.status]}>
                    {maintenanceStatusLabels[record.status]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm text-muted-foreground">
            {t("damageReportsCard.title")}
          </CardTitle>
          <div className="flex items-center gap-2">
            <DamageReportFormDialog
              companyId={profile.company_id}
              vehicles={[
                {
                  id: vehicle.id,
                  make: vehicle.make,
                  model: vehicle.model,
                  license_plate: vehicle.license_plate,
                },
              ]}
              reportedBy={profile.id}
              defaultVehicleId={vehicle.id}
              trigger={
                <Button variant="ghost" size="sm">
                  <Plus className="size-4" />
                  {t("damageReportsCard.reportButton")}
                </Button>
              }
            />
            <Link
              href="/dashboard/damage-reports"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              {t("damageReportsCard.viewAll")}
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {!damageReports?.length ? (
            <p className="text-sm text-muted-foreground">
              {t("damageReportsCard.empty")}
            </p>
          ) : (
            <ul className="flex flex-col divide-y">
              {damageReports.map((report) => (
                <li
                  key={report.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">
                      {formatDate(report.reported_at)}
                    </span>
                    {report.description ? (
                      <span className="text-xs text-muted-foreground truncate max-w-xs">
                        {report.description}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={damageSeverityBadgeVariant[report.severity]}>
                      {damageSeverityLabels[report.severity]}
                    </Badge>
                    <Badge variant={damageStatusBadgeVariant[report.status]}>
                      {damageStatusLabels[report.status]}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
