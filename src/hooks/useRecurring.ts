import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { Category, RecurringTransaction } from "@/types";

export interface RecurringData {
  categories: Category[];
  recurring: RecurringTransaction[];
  loading: boolean;
  error: string | null;
  addRecurring: (r: {
    txType: string;
    categoryId: number;
    amount: number;
    description: string;
    notes: string;
    frequency: string;
    nextDate: string;
  }) => Promise<void>;
  deleteRecurring: (id: number) => Promise<void>;
  toggleRecurring: (id: number, active: boolean) => Promise<void>;
  refresh: () => void;
}

export function useRecurring(): RecurringData {
  const [categories, setCategories] = useState<Category[]>([]);
  const [recurring, setRecurring] = useState<RecurringTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cats, recs] = await Promise.all([
        invoke<Category[]>("get_categories"),
        invoke<RecurringTransaction[]>("get_recurring_transactions"),
      ]);
      setCategories(cats);
      setRecurring(recs);
    } catch (err) {
      setError(typeof err === "string" ? err : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const addRecurring = useCallback(
    async (r: {
      txType: string;
      categoryId: number;
      amount: number;
      description: string;
      notes: string;
      frequency: string;
      nextDate: string;
    }) => {
      await invoke<number>("add_recurring_transaction", {
        txType: r.txType,
        categoryId: r.categoryId,
        amount: r.amount,
        description: r.description,
        notes: r.notes,
        frequency: r.frequency,
        nextDate: r.nextDate,
      });
      await fetchAll();
    },
    [fetchAll]
  );

  const deleteRecurring = useCallback(
    async (id: number) => {
      await invoke<void>("delete_recurring_transaction", { id });
      await fetchAll();
    },
    [fetchAll]
  );

  const toggleRecurring = useCallback(
    async (id: number, active: boolean) => {
      await invoke<void>("toggle_recurring_transaction", { id, active });
      await fetchAll();
    },
    [fetchAll]
  );

  return {
    categories,
    recurring,
    loading,
    error,
    addRecurring,
    deleteRecurring,
    toggleRecurring,
    refresh: fetchAll,
  };
}
