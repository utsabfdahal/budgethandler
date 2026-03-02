import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Loader2, X } from "lucide-react";
import type { Category, TransactionRow } from "@/types";

// ── Zod schema ────────────────────────────────────────────────

const ledgerSchema = z.object({
  date: z.string().min(1, "Date is required"),
  txType: z.enum(["Income", "Expense"], {
    message: "Type is required",
  }),
  categoryId: z.coerce.number().positive("Please select a category"),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  description: z.string().optional().default(""),
  notes: z.string().optional().default(""),
});

type LedgerFormValues = z.output<typeof ledgerSchema>;

// ── Props ─────────────────────────────────────────────────────

interface LedgerFormProps {
  categories: Category[];
  editingTransaction?: TransactionRow | null;
  onSubmit: (tx: {
    date: string;
    txType: "Income" | "Expense";
    categoryId: number;
    amount: number;
    description: string;
    notes: string;
  }) => Promise<void>;
  onUpdate?: (
    id: number,
    tx: {
      date: string;
      txType: "Income" | "Expense";
      categoryId: number;
      amount: number;
      description: string;
      notes: string;
    }
  ) => Promise<void>;
  onCancelEdit?: () => void;
}

// ── Component ─────────────────────────────────────────────────

export function LedgerForm({
  categories,
  editingTransaction,
  onSubmit,
  onUpdate,
  onCancelEdit,
}: LedgerFormProps) {
  const isEditing = !!editingTransaction;

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LedgerFormValues>({
    resolver: zodResolver(ledgerSchema) as any,
    defaultValues: {
      date: new Date().toISOString().slice(0, 10),
      txType: "Expense",
      categoryId: 0,
      amount: 0,
      description: "",
      notes: "",
    },
  });

  // Populate form when editing
  useEffect(() => {
    if (editingTransaction) {
      reset({
        date: editingTransaction.date,
        txType: editingTransaction.type,
        categoryId: editingTransaction.category_id,
        amount: editingTransaction.amount,
        description: editingTransaction.description,
        notes: editingTransaction.notes || "",
      });
    }
  }, [editingTransaction, reset]);

  // ── Dependent dropdown: filter categories by selected type ──
  const selectedType = watch("txType");

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === selectedType),
    [categories, selectedType]
  );

  // ── Submit handler ──────────────────────────────────────────
  const onFormSubmit = async (data: LedgerFormValues) => {
    try {
      const payload = {
        date: data.date,
        txType: data.txType,
        categoryId: data.categoryId,
        amount: data.amount,
        description: data.description,
        notes: data.notes,
      };

      if (isEditing && onUpdate && editingTransaction) {
        await onUpdate(editingTransaction.id, payload);
        toast.success("Transaction updated");
        onCancelEdit?.();
      } else {
        await onSubmit(payload);
        toast.success("Transaction logged successfully");
      }

      reset({
        date: new Date().toISOString().slice(0, 10),
        txType: data.txType,
        categoryId: 0,
        amount: 0,
        description: "",
        notes: "",
      });
    } catch (err) {
      toast.error(typeof err === "string" ? err : String(err));
    }
  };

  const handleCancel = () => {
    reset({
      date: new Date().toISOString().slice(0, 10),
      txType: "Expense",
      categoryId: 0,
      amount: 0,
      description: "",
      notes: "",
    });
    onCancelEdit?.();
  };

  return (
    <form
      onSubmit={handleSubmit(onFormSubmit)}
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {/* Editing banner */}
      {isEditing && (
        <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-2 rounded-md bg-[var(--color-accent)] px-3 py-2 text-sm">
          <span className="font-medium">Editing transaction</span>
          <button
            type="button"
            onClick={handleCancel}
            className="ml-auto rounded p-0.5 hover:bg-[var(--color-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Date */}
      <div className="grid gap-1.5">
        <Label htmlFor="date">Date</Label>
        <Input id="date" type="date" {...register("date")} />
        {errors.date && (
          <p className="text-xs text-[var(--color-destructive)]">
            {errors.date.message}
          </p>
        )}
      </div>

      {/* Type */}
      <div className="grid gap-1.5">
        <Label htmlFor="txType">Type</Label>
        <Select id="txType" {...register("txType")}>
          <option value="Expense">Expense</option>
          <option value="Income">Income</option>
        </Select>
        {errors.txType && (
          <p className="text-xs text-[var(--color-destructive)]">
            {errors.txType.message}
          </p>
        )}
      </div>

      {/* Category (dependent on Type) */}
      <div className="grid gap-1.5">
        <Label htmlFor="categoryId">Category</Label>
        <Select id="categoryId" {...register("categoryId")}>
          <option value={0} disabled>
            Select a category…
          </option>
          {filteredCategories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </Select>
        {errors.categoryId && (
          <p className="text-xs text-[var(--color-destructive)]">
            {errors.categoryId.message}
          </p>
        )}
      </div>

      {/* Amount */}
      <div className="grid gap-1.5">
        <Label htmlFor="amount">Amount ($)</Label>
        <Input
          id="amount"
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          {...register("amount")}
        />
        {errors.amount && (
          <p className="text-xs text-[var(--color-destructive)]">
            {errors.amount.message}
          </p>
        )}
      </div>

      {/* Description */}
      <div className="grid gap-1.5">
        <Label htmlFor="description">Description</Label>
        <Input
          id="description"
          placeholder="Brief description…"
          {...register("description")}
        />
      </div>

      {/* Notes */}
      <div className="grid gap-1.5">
        <Label htmlFor="notes">Notes</Label>
        <Input
          id="notes"
          placeholder="Additional notes…"
          {...register("notes")}
        />
      </div>

      {/* Submit / Cancel */}
      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
        <Button type="submit" className="flex-1" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : isEditing ? (
            "Update Transaction"
          ) : (
            "Add Transaction"
          )}
        </Button>
        {isEditing && (
          <Button type="button" variant="outline" onClick={handleCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
