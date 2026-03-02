import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { Category, TransactionRow } from "@/types";

export interface LedgerFilters {
  searchQuery: string;
  filterType: "" | "Income" | "Expense";
  filterCategoryId: number; // 0 = all
}

export interface LedgerData {
  categories: Category[];
  transactions: TransactionRow[];
  loading: boolean;
  error: string | null;
  filters: LedgerFilters;
  setSearchQuery: (q: string) => void;
  setFilterType: (t: "" | "Income" | "Expense") => void;
  setFilterCategoryId: (id: number) => void;
  addTransaction: (tx: {
    date: string;
    txType: "Income" | "Expense";
    categoryId: number;
    amount: number;
    description: string;
    notes: string;
  }) => Promise<void>;
  updateTransaction: (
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
  deleteTransaction: (id: number) => Promise<void>;
  refresh: () => void;
}

export function useLedger(): LedgerData {
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"" | "Income" | "Expense">("");
  const [filterCategoryId, setFilterCategoryId] = useState(0);

  const fetchTransactions = useCallback(
    async (search: string, txType: string, catId: number) => {
      const txs = await invoke<TransactionRow[]>("get_transactions", {
        startDate: null,
        endDate: null,
        txType: txType || null,
        categoryId: catId || null,
        search: search || null,
      });
      setTransactions(txs);
    },
    []
  );

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const cats = await invoke<Category[]>("get_categories");
      setCategories(cats);
      await fetchTransactions(searchQuery, filterType, filterCategoryId);
    } catch (err) {
      setError(typeof err === "string" ? err : String(err));
    } finally {
      setLoading(false);
    }
  }, [fetchTransactions, searchQuery, filterType, filterCategoryId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Process recurring transactions on first load
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    invoke<number>("process_recurring_transactions", { today }).catch(() => {
      // silently ignore — recurring table might not exist yet on first run
    });
  }, []);

  const addTransaction = useCallback(
    async (tx: {
      date: string;
      txType: "Income" | "Expense";
      categoryId: number;
      amount: number;
      description: string;
      notes: string;
    }) => {
      await invoke<number>("add_transaction", {
        date: tx.date,
        txType: tx.txType,
        categoryId: tx.categoryId,
        amount: tx.amount,
        description: tx.description,
        notes: tx.notes,
      });
      await fetchAll();
    },
    [fetchAll]
  );

  const updateTransaction = useCallback(
    async (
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
      await invoke<void>("update_transaction", {
        id,
        date: tx.date,
        txType: tx.txType,
        categoryId: tx.categoryId,
        amount: tx.amount,
        description: tx.description,
        notes: tx.notes,
      });
      await fetchAll();
    },
    [fetchAll]
  );

  const deleteTransaction = useCallback(
    async (id: number) => {
      await invoke<void>("delete_transaction", { id });
      await fetchAll();
    },
    [fetchAll]
  );

  return {
    categories,
    transactions,
    loading,
    error,
    filters: { searchQuery, filterType, filterCategoryId },
    setSearchQuery,
    setFilterType,
    setFilterCategoryId,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    refresh: fetchAll,
  };
}
