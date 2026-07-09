// src/presenters/useTransactionsPresenter.js
import { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import { transactionModel } from "../models/transactionModel";
import { settingsModel } from "../models/settingsModel";
import { printReceiptSmart } from "../utils/printReceipt";
import { usePrinterContext } from "../context/PrinterContext";

export function useTransactionsPresenter() {
  const [transactions, setTransactions] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [selected, setSelected] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [storeSettings, setStoreSettings] = useState({});

  const printer = usePrinterContext();

  useEffect(() => {
    settingsModel
      .get()
      .then((r) => setStoreSettings(r.data || {}))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await transactionModel.list({
        start_date: startDate,
        end_date: endDate,
        payment_method: paymentMethod,
        page,
        limit,
      });
      setTransactions(res.data);
      setTotal(res.total);
    } catch {
      toast.error("Gagal memuat transaksi");
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, paymentMethod, page, limit]);

  useEffect(() => {
    load();
  }, [load]);

  async function viewDetail(id) {
    setLoadingDetail(true);
    try {
      const res = await transactionModel.getById(id);
      setSelected(res.data);
    } catch {
      toast.error("Gagal memuat detail transaksi");
    } finally {
      setLoadingDetail(false);
    }
  }

  function closeDetail() {
    setSelected(null);
  }

  async function printReceipt(transaction) {
    await printReceiptSmart(transaction, storeSettings, printer);
  }

  function resetFilters() {
    setStartDate("");
    setEndDate("");
    setPaymentMethod("");
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    transactions,
    total,
    page,
    limit,
    totalPages,
    loading,
    startDate,
    endDate,
    paymentMethod,
    selected,
    loadingDetail,
    printer,
    storeSettings,
    setStartDate,
    setEndDate,
    setPaymentMethod,
    setPage,
    viewDetail,
    closeDetail,
    resetFilters,
    reload: load,
    printReceipt,
  };
}
