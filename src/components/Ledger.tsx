import { useState } from "react";
import { toast } from "sonner";
import { useLedger } from "@/hooks/useLedger";
import { LedgerForm } from "@/components/forms/LedgerForm";
import { LedgerTable } from "@/components/LedgerTable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Loader2, AlertCircle, BookOpen, Search } from "lucide-react";
import type { TransactionRow } from "@/types";

export function Ledger() {
  const {
    categories,
    transactions,
    loading,
    error,
    filters,
    setSearchQuery,
    setFilterType,
    setFilterCategoryId,
    addTransaction,
    updateTransaction,
    deleteTransaction,
  } = useLedger();

  const [editingTx, setEditingTx] = useState<TransactionRow | null>(null);

  const handleDelete = async (id: number) => {
    try {
      await deleteTransaction(id);
      toast.success("Transaction deleted");
    } catch (err) {
      toast.error(typeof err === "string" ? err : String(err));
    }
  };

  const handleUpdate = async (
    id: number,
    tx: {
      date: string;
      txType: "Income" | "Expense";
      categoryId: number;
      amount: number;
      description: string;
      notes: string;
    }
  ) => {
    await updateTransaction(id, tx);
    setEditingTx(null);
  };

  // Filter categories shown in dropdown based on selected type filter
  const filterCategories =
    filters.filterType === ""
      ? categories
      : categories.filter((c) => c.type === filters.filterType);

  return (
    <div className="space-y-6">
      {/* ── Header ────────────────────────────────────────── */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Ledger</h2>
        <p className="text-sm text-[var(--color-muted-foreground)]">
          Record, search, and manage all hotel transactions.
        </p>
      </div>

      {/* ── Error banner ─────────────────────────────────── */}
      {error && (
        <div className="flex items-center gap-2 rounded-[var(--radius)] border border-[var(--color-destructive)] bg-[var(--color-destructive)]/10 px-4 py-3 text-sm text-[var(--color-destructive)]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* ── Transaction Form ─────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {editingTx ? "Edit Transaction" : "New Transaction"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--color-muted-foreground)]" />
            </div>
          ) : (
            <LedgerForm
              categories={categories}
              editingTransaction={editingTx}
              onSubmit={addTransaction}
              onUpdate={handleUpdate}
              onCancelEdit={() => setEditingTx(null)}
            />
          )}
        </CardContent>
      </Card>

      {/* ── Search & Filters ─────────────────────────────── */}
      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <BookOpen className="h-4 w-4 text-[var(--color-muted-foreground)]" />
          <CardTitle className="text-base">Transactions</CardTitle>
          <span className="ml-auto text-xs text-[var(--color-muted-foreground)]">
            {transactions.length} record{transactions.length !== 1 ? "s" : ""}
          </span>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filter row */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-[var(--color-muted-foreground)]" />
              <Input
                placeholder="Search description, notes, category…"
                className="pl-9"
                value={filters.searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Select
              value={filters.filterType}
              onChange={(e) =>
                setFilterType(
                  e.target.value as "" | "Income" | "Expense"
                )
              }
            >
              <option value="">All Types</option>
              <option value="Income">Income</option>
              <option value="Expense">Expense</option>
            </Select>
            <Select
              value={filters.filterCategoryId}
              onChange={(e) => setFilterCategoryId(Number(e.target.value))}
            >
              <option value={0}>All Categories</option>
              {filterCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          {/* Table */}
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--color-muted-foreground)]" />
            </div>
          ) : (
            <LedgerTable
              transactions={transactions}
              onEdit={(tx) => setEditingTx(tx)}
              onDelete={handleDelete}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
