// src/presenters/useDashboardPresenter.js
import { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import { transactionModel } from "../models/transactionModel";
import { accountingModel } from "../models/accountingModel";
import { formatShortDate } from "../utils/format";

function firstDayOfThisMonth() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split("T")[0];
}
function today() {
  return new Date().toISOString().split("T")[0];
}

export function useDashboardPresenter() {
  const [summary, setSummary] = useState(null);
  const [incomeStatement, setIncomeStatement] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingIncome, setLoadingIncome] = useState(true);

  // Rentang waktu grafik tren pendapatan — bisa dipilih user (7/14/30 hari).
  const [chartRangeDays, setChartRangeDays] = useState(7);
  const [revenueHistory, setRevenueHistory] = useState(null);
  const [loadingChart, setLoadingChart] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await transactionModel.getDashboardSummary();
      setSummary(res.data);
    } catch {
      toast.error("Gagal memuat dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRevenueHistory = useCallback(async (days) => {
    setLoadingChart(true);
    try {
      const res = await transactionModel.getDashboardRevenueHistory(days);
      setRevenueHistory(res.data);
    } catch {
      // Diam-diam gagal — grafik akan fallback ke data 7 hari dari ringkasan utama.
    } finally {
      setLoadingChart(false);
    }
  }, []);

  useEffect(() => {
    loadRevenueHistory(chartRangeDays);
  }, [chartRangeDays, loadRevenueHistory]);

  const loadIncomeStatement = useCallback(async () => {
    setLoadingIncome(true);
    try {
      const res = await accountingModel.getIncomeStatement({
        start_date: firstDayOfThisMonth(),
        end_date: today(),
      });
      setIncomeStatement(res.data);
    } catch {
      // Ringkasan laba rugi bersifat pelengkap — gagal diam-diam, jangan ganggu dashboard utama
    } finally {
      setLoadingIncome(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
    loadIncomeStatement();
  }, [loadSummary, loadIncomeStatement]);

  function refresh() {
    loadSummary();
    loadIncomeStatement();
  }

  const todayRevenuePct =
    summary?.yesterday?.revenue > 0
      ? (
          ((summary.today.revenue - summary.yesterday.revenue) /
            summary.yesterday.revenue) *
          100
        ).toFixed(1)
      : null;
  const todayTxPct =
    summary?.yesterday?.tx_count > 0
      ? (
          ((summary.today.tx_count - summary.yesterday.tx_count) /
            summary.yesterday.tx_count) *
          100
        ).toFixed(1)
      : null;

  const chartSource = revenueHistory || summary?.last7Days || [];
  const chartData = chartSource.map((d) => ({
    date: formatShortDate(d.date),
    revenue: Math.round(d.revenue),
    tx: d.tx_count,
  }));

  return {
    summary,
    loading,
    chartData,
    todayRevenuePct,
    todayTxPct,
    incomeStatement,
    loadingIncome,
    chartRangeDays,
    setChartRangeDays,
    loadingChart,
    refresh,
  };
}
