import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Pencil, Trash2 } from "lucide-react";
import type { TransactionRow } from "@/types";

interface LedgerTableProps {
  transactions: TransactionRow[];
  onEdit?: (tx: TransactionRow) => void;
  onDelete?: (id: number) => void;
}

function formatDate(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatCurrency(value: number): string {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function LedgerTable({
  transactions,
  onEdit,
  onDelete,
}: LedgerTableProps) {
  if (transactions.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-[var(--color-muted-foreground)]">
        No transactions found. Use the form above to add one.
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Category</TableHead>
          <TableHead>Description</TableHead>
          <TableHead>Notes</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((tx) => (
          <TableRow key={tx.id}>
            <TableCell className="whitespace-nowrap">
              {formatDate(tx.date)}
            </TableCell>
            <TableCell>
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                  tx.type === "Income"
                    ? "bg-[var(--color-income)]/15 text-[var(--color-income)]"
                    : "bg-[var(--color-expense)]/15 text-[var(--color-expense)]"
                )}
              >
                {tx.type}
              </span>
            </TableCell>
            <TableCell>{tx.category_name}</TableCell>
            <TableCell className="max-w-[180px] truncate text-[var(--color-muted-foreground)]">
              {tx.description || "—"}
            </TableCell>
            <TableCell className="max-w-[150px] truncate text-[var(--color-muted-foreground)] text-xs">
              {tx.notes || "—"}
            </TableCell>
            <TableCell
              className={cn(
                "text-right font-medium whitespace-nowrap",
                tx.type === "Income"
                  ? "text-[var(--color-income)]"
                  : "text-[var(--color-expense)]"
              )}
            >
              {tx.type === "Income" ? "+" : "−"}
              {formatCurrency(tx.amount)}
            </TableCell>
            <TableCell className="text-right">
              <div className="flex items-center justify-end gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onEdit?.(tx)}
                  className="h-7 w-7 p-0"
                  title="Edit"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onDelete?.(tx.id)}
                  className="h-7 w-7 p-0 text-[var(--color-destructive)] hover:text-[var(--color-destructive)]"
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
