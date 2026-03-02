import { useState, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { toast } from "sonner";
import { useProfitLoss } from "@/hooks/useProfitLoss";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Loader2,
  AlertCircle,
  FileBarChart,
  Download,
  TrendingUp,
  TrendingDown,
} from "lucide-react";

function fmt(n: number): string {
  return `$${Math.abs(n).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getMonthRange(): { start: string; end: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
  return {
    start: `${y}-${m}-01`,
    end: `${y}-${m}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function ProfitLoss() {
  const defaults = getMonthRange();
  const [startDate, setStartDate] = useState(defaults.start);
  const [endDate, setEndDate] = useState(defaults.end);
  const { data, loading, error } = useProfitLoss(startDate, endDate);

  const exportCsv = useCallback(async () => {
    try {
      const csv = await invoke<string>("export_pnl_csv", {
        startDate,
        endDate,
      });
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `PnL_${startDate}_to_${endDate}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("P&L exported as CSV");
    } catch (err) {
      toast.error(typeof err === "string" ? err : String(err));
    }
  }, [startDate, endDate]);

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <FileBarChart className="h-6 w-6" />
            Profit & Loss Statement
          </h2>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Financial summary for the selected period.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={exportCsv}>
          <Download className="mr-1 h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* ── Date Range ── */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex items-end gap-4">
            <div className="grid gap-1">
              <Label className="text-xs">From</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">To</Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Error ── */}
      {error && (
        <div className="flex items-center gap-2 rounded-[var(--radius)] border border-[var(--color-destructive)] bg-[var(--color-destructive)]/10 px-4 py-3 text-sm text-[var(--color-destructive)]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* ── Loading ── */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--color-muted-foreground)]" />
        </div>
      )}

      {/* ── P&L Statement ── */}
      {data && !loading && (
        <div className="space-y-6">
          {/* Revenue / Income */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-[var(--color-income)]">
                <TrendingUp className="h-4 w-4" />
                Revenue (Income)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.income_items.length === 0 ? (
                <p className="text-sm text-[var(--color-muted-foreground)]">
                  No income recorded for this period.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.income_items.map((item) => (
                      <TableRow key={item.category_name}>
                        <TableCell>{item.category_name}</TableCell>
                        <TableCell className="text-right font-medium text-[var(--color-income)]">
                          {fmt(item.total_amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="font-bold border-t-2">
                      <TableCell>Total Income</TableCell>
                      <TableCell className="text-right text-[var(--color-income)]">
                        {fmt(data.total_income)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Expenses */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-[var(--color-expense)]">
                <TrendingDown className="h-4 w-4" />
                Expenses
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.expense_items.length === 0 ? (
                <p className="text-sm text-[var(--color-muted-foreground)]">
                  No expenses recorded for this period.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.expense_items.map((item) => (
                      <TableRow key={item.category_name}>
                        <TableCell>{item.category_name}</TableCell>
                        <TableCell className="text-right font-medium text-[var(--color-expense)]">
                          {fmt(item.total_amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="font-bold border-t-2">
                      <TableCell>Total Expenses</TableCell>
                      <TableCell className="text-right text-[var(--color-expense)]">
                        {fmt(data.total_expense)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Net Profit */}
          <Card
            className={
              data.net_profit >= 0
                ? "border-[var(--color-income)]"
                : "border-[var(--color-expense)]"
            }
          >
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <span className="text-lg font-bold">Net Profit / (Loss)</span>
                <span
                  className={`text-2xl font-bold ${
                    data.net_profit >= 0
                      ? "text-[var(--color-income)]"
                      : "text-[var(--color-expense)]"
                  }`}
                >
                  {data.net_profit < 0 ? "(" : ""}
                  {fmt(data.net_profit)}
                  {data.net_profit < 0 ? ")" : ""}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
