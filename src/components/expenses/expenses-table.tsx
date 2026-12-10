"use client";

import { Fuel, Pencil, Plus, Receipt, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { useFormatCurrency } from "@/components/currency-provider";
import { ExportButton } from "@/components/dashboard/export-button";
import { ExpenseFormDialog } from "@/components/expenses/expense-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  filterExpenses,
  getExpenseCategoryLabels,
} from "@/lib/expenses";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";
import { formatDate } from "@/lib/vehicles";

type Expense = Database["public"]["Tables"]["expenses"]["Row"];
type VehicleOption = {
  id: string;
  make: string;
  model: string;
  license_plate: string;
};

export function ExpensesTable({
  expenses,
  vehicles,
  fuelExpenseIds,
  companyId,
  canManage,
}: {
  expenses: Expense[];
  vehicles: VehicleOption[];
  // Expenses owned by a fill-up; the fuel log keeps them in sync.
  fuelExpenseIds: string[];
  companyId: string;
  canManage: boolean;
}) {
  const t = useTranslations("expenses");
  const formatCurrency = useFormatCurrency();
  const tCommon = useTranslations("common");
  const expenseCategoryLabels = getExpenseCategoryLabels(t);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const fuelExpenseIdSet = useMemo(
    () => new Set(fuelExpenseIds),
    [fuelExpenseIds]
  );

  const vehicleById = useMemo(
    () => new Map(vehicles.map((vehicle) => [vehicle.id, vehicle])),
    [vehicles]
  );

  const filtered = useMemo(
    () => filterExpenses(expenses, { category: categoryFilter }),
    [expenses, categoryFilter]
  );

  const total = useMemo(
    () => filtered.reduce((sum, expense) => sum + expense.amount, 0),
    [filtered]
  );

  async function handleDelete(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    return { error: error?.message };
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("table.heading")}
          </h1>
          <p className="text-muted-foreground">
            {t("table.summary", {
              count: filtered.length,
              total: formatCurrency(total),
            })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportButton
            dataset="expenses"
            filters={{ category: categoryFilter }}
            disabled={filtered.length === 0}
          />
          {canManage ? (
            <ExpenseFormDialog
              companyId={companyId}
              vehicles={vehicles}
              trigger={
                <Button>
                  <Plus className="size-4" />
                  {t("table.addButton")}
                </Button>
              }
            />
          ) : null}
        </div>
      </div>

      <Select value={categoryFilter} onValueChange={(v) => setCategoryFilter(v ?? "all")}>
        <SelectTrigger className="sm:w-56">
          <SelectValue>
            {(value: string | null) =>
              value && value !== "all"
                ? expenseCategoryLabels[value as keyof typeof expenseCategoryLabels]
                : t("table.filters.allCategories")
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("table.filters.allCategories")}</SelectItem>
          {Object.entries(expenseCategoryLabels).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted">
              <Receipt className="size-6 text-muted-foreground" />
            </div>
            <div>
              <h2 className="font-medium">
                {expenses.length === 0
                  ? t("table.emptyState.noExpensesTitle")
                  : t("table.emptyState.noMatchTitle")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {expenses.length === 0
                  ? t("table.emptyState.trackCosts")
                  : t("table.emptyState.tryDifferentCategory")}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card shadow-xs dark:shadow-none">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("table.columns.date")}</TableHead>
                <TableHead>{t("table.columns.category")}</TableHead>
                <TableHead>{t("table.columns.vehicle")}</TableHead>
                <TableHead>{t("table.columns.description")}</TableHead>
                <TableHead>{t("table.columns.amount")}</TableHead>
                {canManage ? <TableHead className="w-20" /> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((expense) => {
                const vehicle = expense.vehicle_id
                  ? vehicleById.get(expense.vehicle_id)
                  : null;

                return (
                  <TableRow key={expense.id}>
                    <TableCell>{formatDate(expense.expense_date)}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {expenseCategoryLabels[expense.category]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {vehicle ? `${vehicle.make} ${vehicle.model}` : "—"}
                    </TableCell>
                    <TableCell className="max-w-xs truncate">
                      {expense.description ?? "—"}
                    </TableCell>
                    <TableCell className="font-medium">
                      {formatCurrency(expense.amount)}
                    </TableCell>
                    {canManage && fuelExpenseIdSet.has(expense.id) ? (
                      <TableCell>
                        <Link
                          href={
                            expense.vehicle_id
                              ? {
                                  pathname: "/dashboard/fuel",
                                  query: { vehicle: expense.vehicle_id },
                                }
                              : "/dashboard/fuel"
                          }
                          title={t("table.fromFuelLogHint")}
                          className={buttonVariants({
                            variant: "ghost",
                            size: "icon-sm",
                          })}
                        >
                          <Fuel className="size-4" />
                          <span className="sr-only">
                            {t("table.fromFuelLog")}
                          </span>
                        </Link>
                      </TableCell>
                    ) : canManage ? (
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <ExpenseFormDialog
                            companyId={companyId}
                            vehicles={vehicles}
                            expense={expense}
                            trigger={
                              <Button variant="ghost" size="icon-sm">
                                <Pencil className="size-4" />
                                <span className="sr-only">
                                  {tCommon("actions.edit")}
                                </span>
                              </Button>
                            }
                          />
                          <ConfirmDeleteDialog
                            title={t("table.deleteDialog.title")}
                            description={t("table.deleteDialog.description")}
                            onConfirm={() => handleDelete(expense.id)}
                            trigger={
                              <Button variant="ghost" size="icon-sm">
                                <Trash2 className="size-4" />
                                <span className="sr-only">
                                  {tCommon("actions.delete")}
                                </span>
                              </Button>
                            }
                          />
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
