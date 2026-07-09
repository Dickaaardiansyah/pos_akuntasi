// src/presenters/useReportsPresenter.js
import { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import { transactionModel } from "../models/transactionModel";

function defaultStart() {
  return new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0];
}
function defaultEnd() {
  return new Date().toISOString().split("T")[0];
}

export function useReportsPresenter() {
  const [period, setPeriod] = useState("daily");
  const [startDate, setStartDate] = useState(defaultStart());
  const [endDate, setEndDate] = useState(defaultEnd());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await transactionModel.getSalesReport({ period, start_date: startDate, end_date: endDate });
      setReport(res.data);
    } catch {
      toast.error("Gagal memuat laporan");
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate]);

  useEffect(() => { load(); }, [load]);

  const chartData = (report?.salesData || []).map((d) => ({
    period: d.period,
    revenue: Math.round(d.revenue),
    transactions: d.transaction_count,
  }));

  return { period, setPeriod, startDate, setStartDate, endDate, setEndDate, report, chartData, loading, reload: load };
}
