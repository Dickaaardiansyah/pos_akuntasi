// src/presenters/useCashRegisterPresenter.js
// ─────────────────────────────────────────────────────────────────────────────
// PRESENTER LAYER — menghubungkan View (CashRegister.jsx) dengan Model
// (cashRegisterModel). Menangani: status sesi kas aktif, buka kas, catat
// cash in/out, tutup kas (rekonsiliasi selisih), dan riwayat sesi.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import { cashRegisterModel } from "../models/cashRegisterModel";
import { useAuth } from "../context/AuthContext";

export function useCashRegisterPresenter() {
  const { user } = useAuth();
  const [tab, setTab] = useState("kas"); // kas | riwayat

  // ─── Sesi kas aktif ───────────────────────────────────────────────────
  const [shift, setShift] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cashOutCategories, setCashOutCategories] = useState([]);
  const [cashInCategories, setCashInCategories] = useState([]);

  const loadActive = useCallback(async () => {
    setLoading(true);
    try {
      const res = await cashRegisterModel.getActive();
      setShift(res.data);
    } catch {
      toast.error("Gagal memuat status kas");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActive();
    cashRegisterModel
      .getCashOutCategories()
      .then((res) => setCashOutCategories(res.data))
      .catch(() => {});
    cashRegisterModel
      .getCashInCategories()
      .then((res) => setCashInCategories(res.data))
      .catch(() => {});
  }, [loadActive]);

  // ─── Buka kas ─────────────────────────────────────────────────────────
  const [openingBalance, setOpeningBalance] = useState("");
  const [openingNotes, setOpeningNotes] = useState("");
  const [opening, setOpening] = useState(false);

  async function openShift() {
    if (openingBalance === "" || Number(openingBalance) < 0) {
      toast.error("Modal awal kas wajib diisi dan tidak boleh negatif");
      return false;
    }
    setOpening(true);
    try {
      const res = await cashRegisterModel.open({
        opening_balance: Number(openingBalance),
        opening_notes: openingNotes,
        opened_by: user?.name || "Admin",
      });
      setShift(res.data);
      setOpeningBalance("");
      setOpeningNotes("");
      toast.success("Kas berhasil dibuka");
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    } finally {
      setOpening(false);
    }
  }

  // ─── Catat pengeluaran/pemasukan kas ───────────────────────────────────
  const [movementSubmitting, setMovementSubmitting] = useState(false);

  async function addMovement({ type, category, amount, description }) {
    if (!category) {
      toast.error("Pilih kategori terlebih dahulu");
      return false;
    }
    if (!amount || Number(amount) <= 0) {
      toast.error("Jumlah harus lebih dari 0");
      return false;
    }
    setMovementSubmitting(true);
    try {
      const res = await cashRegisterModel.createMovement({
        type,
        category,
        amount: Number(amount),
        description,
        created_by: user?.name || "Admin",
      });
      setShift(res.data);
      toast.success(
        type === "out" ? "Pengeluaran kas tercatat" : "Pemasukan kas tercatat",
      );
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    } finally {
      setMovementSubmitting(false);
    }
  }

  async function deleteMovement(id) {
    try {
      const res = await cashRegisterModel.deleteMovement(id);
      setShift(res.data);
      toast.success("Catatan kas dihapus");
    } catch (e) {
      toast.error(e.message);
    }
  }

  // ─── Tutup kas ──────────────────────────────────────────────────────────
  const [closing, setClosing] = useState(false);
  const [closeResult, setCloseResult] = useState(null); // hasil rekonsiliasi utk ditampilkan setelah tutup kas

  async function closeShift({ closingBalancePhysical, closingNotes }) {
    if (
      closingBalancePhysical === "" ||
      closingBalancePhysical === undefined ||
      Number(closingBalancePhysical) < 0
    ) {
      toast.error("Jumlah kas fisik hasil hitung wajib diisi");
      return false;
    }
    setClosing(true);
    try {
      const res = await cashRegisterModel.close(shift.id, {
        closing_balance_physical: Number(closingBalancePhysical),
        closing_notes: closingNotes,
        closed_by: user?.name || "Admin",
      });
      setCloseResult(res.data);
      setShift(null);
      toast.success("Kas berhasil ditutup");
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    } finally {
      setClosing(false);
    }
  }

  // ─── Riwayat sesi kas ───────────────────────────────────────────────────
  const [history, setHistory] = useState([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [selectedHistory, setSelectedHistory] = useState(null);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await cashRegisterModel.history({
        page: historyPage,
        limit: 20,
      });
      setHistory(res.data);
      setHistoryTotal(res.total);
    } catch {
      toast.error("Gagal memuat riwayat tutup kas");
    } finally {
      setHistoryLoading(false);
    }
  }, [historyPage]);

  useEffect(() => {
    if (tab === "riwayat") loadHistory();
  }, [tab, loadHistory]);

  async function viewHistoryDetail(id) {
    try {
      const res = await cashRegisterModel.getById(id);
      setSelectedHistory(res.data);
    } catch {
      toast.error("Gagal memuat detail sesi kas");
    }
  }

  return {
    tab,
    setTab,
    shift,
    loading,
    cashOutCategories,
    cashInCategories,
    reload: loadActive,

    openingBalance,
    setOpeningBalance,
    openingNotes,
    setOpeningNotes,
    opening,
    openShift,

    movementSubmitting,
    addMovement,
    deleteMovement,

    closing,
    closeShift,
    closeResult,
    setCloseResult,

    history,
    historyTotal,
    historyPage,
    setHistoryPage,
    historyLoading,
    selectedHistory,
    setSelectedHistory,
    viewHistoryDetail,
  };
}
