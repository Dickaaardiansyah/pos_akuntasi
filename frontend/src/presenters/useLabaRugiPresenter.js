// src/presenters/useLabaRugiPresenter.js
// ─────────────────────────────────────────────────────────────────────────────
// PRESENTER LAYER — fitur baru: Laporan Laba Rugi & manajemen biaya operasional.
// Menghubungkan View (LabaRugi.jsx) dengan Model (accountingModel).
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import { accountingModel } from "../models/accountingModel";

function firstDayOfThisMonth() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split("T")[0];
}
function today() {
  return new Date().toISOString().split("T")[0];
}

export const EMPTY_EXPENSE_FORM = { expense_date: today(), category: "lainnya", description: "", amount: "" };

export function useLabaRugiPresenter() {
  const [startDate, setStartDate] = useState(firstDayOfThisMonth());
  const [endDate, setEndDate] = useState(today());
  const [statement, setStatement] = useState(null);
  const [trend, setTrend] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("statement"); // statement | expenses

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [statementRes, trendRes, expenseRes, categoryRes] = await Promise.all([
        accountingModel.getIncomeStatement({ start_date: startDate, end_date: endDate }),
        accountingModel.getMonthlyTrend(),
        accountingModel.listExpenses({ startDate, endDate }),
        accountingModel.getExpenseCategories(),
      ]);
      setStatement(statementRes.data);
      setTrend(trendRes.data);
      setExpenses(expenseRes.data);
      setCategories(categoryRes.data);
    } catch (e) {
      toast.error(e.message || "Gagal memuat laporan laba rugi");
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => { load(); }, [load]);

  async function createExpense(payload) {
    try {
      await accountingModel.createExpense(payload);
      toast.success("Biaya operasional dicatat");
      load();
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    }
  }

  async function updateExpense(id, payload) {
    try {
      await accountingModel.updateExpense(id, payload);
      toast.success("Biaya operasional diperbarui");
      load();
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    }
  }

  async function removeExpense(expense) {
    if (!confirm(`Hapus catatan biaya "${expense.description || expense.category}"?`)) return;
    try {
      await accountingModel.removeExpense(expense.id);
      toast.success("Biaya operasional dihapus");
      load();
    } catch (e) {
      toast.error(e.message);
    }
  }

  const trendChartData = trend.map((t) => ({
    month: t.month,
    Pendapatan: t.revenue,
    HPP: t.cogs,
    "Laba Kotor": t.gross_profit,
  }));

  return {
    startDate, setStartDate, endDate, setEndDate, statement, trend, trendChartData,
    expenses, categories, loading, tab, setTab,
    createExpense, updateExpense, removeExpense, reload: load,
  };
}
