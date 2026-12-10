import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/types";

export type SearchItem = {
  id: string;
  title: string;
  subtitle: string;
  group: "vehicles" | "maintenance";
  href: string;
};

// Loaded when the search dialog opens rather than on every dashboard
// request. Row level security limits it to the user's own company.
export async function getSearchIndex(
  supabase: SupabaseClient<Database>
): Promise<SearchItem[]> {
  const [{ data: vehicles }, { data: maintenanceRecords }] = await Promise.all([
    supabase.from("vehicles").select("id, make, model, license_plate"),
    supabase.from("maintenance_records").select("id, title, vehicle_id"),
  ]);

  const vehicleById = new Map((vehicles ?? []).map((v) => [v.id, v]));

  const vehicleItems: SearchItem[] = (vehicles ?? []).map((vehicle) => ({
    id: vehicle.id,
    title: `${vehicle.make} ${vehicle.model}`,
    subtitle: vehicle.license_plate,
    group: "vehicles",
    href: `/dashboard/vehicles/${vehicle.id}`,
  }));

  const maintenanceItems: SearchItem[] = (maintenanceRecords ?? []).map(
    (record) => {
      const vehicle = vehicleById.get(record.vehicle_id);
      return {
        id: record.id,
        title: record.title,
        subtitle: vehicle ? `${vehicle.make} ${vehicle.model}` : "",
        group: "maintenance",
        href: "/dashboard/maintenance",
      };
    }
  );

  return [...vehicleItems, ...maintenanceItems];
}
