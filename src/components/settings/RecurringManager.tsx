import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useRecurring } from "@/hooks/useRecurring";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2, Plus, Trash2, Repeat } from "lucide-react";

// ── Schema ────────────────────────────────────────────────────

const recurringSchema = z.object({
  txType: z.enum(["Income", "Expense"], { message: "Type is required" }),
  categoryId: z.coerce.number().positive("Select a category"),
  amount: z.coerce.number().positive("Amount must be > 0"),
  description: z.string().optional().default(""),
  notes: z.string().optional().default(""),
  frequency: z.enum(["daily", "weekly", "monthly", "yearly"], {
    message: "Select a frequency",
  }),
  nextDate: z.string().min(1, "Start date required"),
});

type RecurringFormValues = z.output<typeof recurringSchema>;

// ── Component ─────────────────────────────────────────────────

export function RecurringManager() {
  const {
    categories,
    recurring,
    loading,
    addRecurring,
    deleteRecurring,
    toggleRecurring,
  } = useRecurring();

  const [showForm, setShowForm] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RecurringFormValues>({
    resolver: zodResolver(recurringSchema) as any,
    defaultValues: {
      txType: "Expense",
      categoryId: 0,
      amount: 0,
      description: "",
      notes: "",
      frequency: "monthly",
      nextDate: new Date().toISOString().slice(0, 10),
    },
  });

  const selectedType = watch("txType");
  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === selectedType),
    [categories, selectedType]
  );

  const onFormSubmit = async (data: RecurringFormValues) => {
    try {
      await addRecurring({
        txType: data.txType,
        categoryId: data.categoryId,
        amount: data.amount,
        description: data.description,
        notes: data.notes,
        frequency: data.frequency,
        nextDate: data.nextDate,
      });
      toast.success("Recurring transaction created");
      reset();
      setShowForm(false);
    } catch (err) {
      toast.error(typeof err === "string" ? err : String(err));
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteRecurring(id);
      toast.success("Recurring transaction removed");
    } catch (err) {
      toast.error(typeof err === "string" ? err : String(err));
    }
  };

  const handleToggle = async (id: number, active: boolean) => {
    try {
      await toggleRecurring(id, active);
      toast.success(active ? "Activated" : "Paused");
    } catch (err) {
      toast.error(typeof err === "string" ? err : String(err));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--color-muted-foreground)]" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[var(--color-muted-foreground)]">
          Automatically generate transactions on a schedule.
        </p>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>
          <Plus className="mr-1 h-4 w-4" />
          {showForm ? "Cancel" : "Add Recurring"}
        </Button>
      </div>

      {/* ── Add form ── */}
      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">New Recurring Transaction</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onFormSubmit)}
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="grid gap-1">
                <Label>Type</Label>
                <Select {...register("txType")}>
                  <option value="Expense">Expense</option>
                  <option value="Income">Income</option>
                </Select>
              </div>
              <div className="grid gap-1">
                <Label>Category</Label>
                <Select {...register("categoryId")}>
                  <option value={0} disabled>
                    Select…
                  </option>
                  {filteredCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                {errors.categoryId && (
                  <p className="text-xs text-[var(--color-destructive)]">
                    {errors.categoryId.message}
                  </p>
                )}
              </div>
              <div className="grid gap-1">
                <Label>Amount ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  {...register("amount")}
                />
                {errors.amount && (
                  <p className="text-xs text-[var(--color-destructive)]">
                    {errors.amount.message}
                  </p>
                )}
              </div>
              <div className="grid gap-1">
                <Label>Frequency</Label>
                <Select {...register("frequency")}>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </Select>
              </div>
              <div className="grid gap-1">
                <Label>Start Date</Label>
                <Input type="date" {...register("nextDate")} />
              </div>
              <div className="grid gap-1">
                <Label>Description</Label>
                <Input placeholder="Brief label…" {...register("description")} />
              </div>
              <div className="grid gap-1">
                <Label>Notes</Label>
                <Input placeholder="Optional…" {...register("notes")} />
              </div>
              <div className="flex items-end">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Create"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* ── Recurring list ── */}
      {recurring.length === 0 ? (
        <p className="py-6 text-center text-sm text-[var(--color-muted-foreground)]">
          No recurring transactions set up yet.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Frequency</TableHead>
              <TableHead>Next Date</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recurring.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                      r.type === "Income"
                        ? "bg-[var(--color-income)]/15 text-[var(--color-income)]"
                        : "bg-[var(--color-expense)]/15 text-[var(--color-expense)]"
                    }`}
                  >
                    {r.type}
                  </span>
                </TableCell>
                <TableCell>{r.category_name}</TableCell>
                <TableCell className="max-w-[150px] truncate text-[var(--color-muted-foreground)]">
                  {r.description || "—"}
                </TableCell>
                <TableCell className="capitalize">
                  <span className="inline-flex items-center gap-1 text-xs">
                    <Repeat className="h-3 w-3" />
                    {r.frequency}
                  </span>
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm">
                  {r.next_date}
                </TableCell>
                <TableCell className="text-right font-medium">
                  ${r.amount.toFixed(2)}
                </TableCell>
                <TableCell>
                  <button
                    onClick={() => handleToggle(r.id, !r.active)}
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium cursor-pointer ${
                      r.active
                        ? "bg-green-500/15 text-green-600"
                        : "bg-gray-500/15 text-gray-500"
                    }`}
                  >
                    {r.active ? "Active" : "Paused"}
                  </button>
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(r.id)}
                    className="h-7 w-7 p-0 text-[var(--color-destructive)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
