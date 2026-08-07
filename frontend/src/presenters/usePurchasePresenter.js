// src/presenters/usePurchasePresenter.js
import { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import { purchaseModel } from "../models/purchaseModel";
import { productModel } from "../models/productModel";

function today() {
  return new Date().toISOString().split("T")[0];
}

function defaultDueDate() {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().split("T")[0];
}

export function usePurchasePresenter() {
  const [tab, setTab] = useState("list"); // list | new | suppliers | report
  const [purchases, setPurchases] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [purchaseRes, supplierRes, productRes] = await Promise.all([
        purchaseModel.list({ page, limit: 20 }),
        purchaseModel.listSuppliers(),
        productModel.list(),
      ]);
      setPurchases(purchaseRes.data);
      setTotal(purchaseRes.total);
      setSuppliers(supplierRes.data);
      setProducts(productRes.data);
    } catch {
      toast.error("Gagal memuat data pembelian");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  async function viewDetail(id) {
    try {
      const res = await purchaseModel.getById(id);
      setSelected(res.data);
    } catch {
      toast.error("Gagal memuat detail pembelian");
    }
  }

  return {
    tab,
    setTab,
    purchases,
    total,
    page,
    setPage,
    suppliers,
    products,
    loading,
    selected,
    setSelected,
    viewDetail,
    reload: load,
  };
}

/**
 * Presenter form pembelian baru: keranjang item + satu supplier untuk seluruh
 * transaksi + nota supplier (opsional, satu file untuk seluruh pembelian).
 */
export function usePurchaseFormPresenter(products, onSuccess) {
  const [items, setItems] = useState([]);
  const [supplierId, setSupplierId] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(today());
  const [notes, setNotes] = useState("");
  const [notaFile, setNotaFileState] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("tunai"); // 'tunai' | 'kredit'
  const [dueDate, setDueDate] = useState(defaultDueDate());
  const [submitting, setSubmitting] = useState(false);

  // Konversi satuan beli (mis. "karung") ke satuan dasar produk (mis. "kg"),
  // memakai product.additional_units yang sudah ada (dipakai juga di kasir).
  // purchase_unit_id === "" berarti beli langsung dalam satuan dasar.
  function conversionOf(item) {
    if (!item.purchase_unit_id) return 1;
    const u = (item.additional_units || []).find(
      (u) => String(u.unit_id) === String(item.purchase_unit_id),
    );
    return parseFloat(u?.conversion_qty) || 1;
  }

  function addItem(product) {
    setItems((prev) => {
      const existing = prev.find((i) => i.product_id === product.id);
      if (existing)
        return prev.map((i) =>
          i.product_id === product.id
            ? { ...i, purchase_qty: (parseFloat(i.purchase_qty) || 0) + 1 }
            : i,
        );
      return [
        ...prev,
        {
          product_id: product.id,
          product_name: product.name,
          base_unit: product.unit,
          base_cost_price: parseFloat(product.cost_price) || 0,
          additional_units: product.additional_units || [],
          purchase_unit_id: "", // "" = satuan dasar
          purchase_qty: 1, // qty dalam satuan yang dipilih (bisa satuan kemasan)
          unit_cost: product.cost_price || 0, // harga beli per satuan yang dipilih
          expiry_date: "",
        },
      ];
    });
  }

  function updateItem(productId, field, value) {
    setItems((prev) =>
      prev.map((i) =>
        i.product_id === productId ? { ...i, [field]: value } : i,
      ),
    );
  }

  // Ganti satuan beli untuk satu item; ikut menyarankan harga modal per
  // satuan baru (harga dasar × faktor konversi) supaya admin tidak perlu
  // hitung manual, tapi tetap bisa diedit.
  function updatePurchaseUnit(productId, unitId) {
    setItems((prev) =>
      prev.map((i) => {
        if (i.product_id !== productId) return i;
        const conv = unitId
          ? parseFloat(
              (i.additional_units || []).find(
                (u) => String(u.unit_id) === String(unitId),
              )?.conversion_qty,
            ) || 1
          : 1;
        return {
          ...i,
          purchase_unit_id: unitId,
          unit_cost: Number((i.base_cost_price * conv).toFixed(2)),
        };
      }),
    );
  }

  function removeItem(productId) {
    setItems((prev) => prev.filter((i) => i.product_id !== productId));
  }

  function setNotaFile(file) {
    setNotaFileState(file || null);
  }

  // Qty dalam satuan dasar produk (mis. 10 karung × 25 kg = 250 kg) — ini
  // yang dikirim ke backend, konsisten dengan Model B (stok selalu dalam
  // satuan dasar).
  function baseQtyOf(item) {
    return (parseFloat(item.purchase_qty) || 0) * conversionOf(item);
  }

  const totalCost = items.reduce(
    (s, i) =>
      s + (parseFloat(i.unit_cost) || 0) * (parseFloat(i.purchase_qty) || 0),
    0,
  );
  const totalQty = items.reduce((s, i) => s + baseQtyOf(i), 0);

  async function submit() {
    if (items.length === 0) {
      toast.error("Tambahkan minimal satu produk");
      return false;
    }
    for (const i of items) {
      const qty = parseFloat(i.purchase_qty);
      if (isNaN(qty) || qty <= 0) {
        toast.error(`Qty untuk "${i.product_name}" tidak valid`);
        return false;
      }
    }
    if (paymentMethod === "kredit" && !supplierName?.trim()) {
      toast.error("Supplier wajib dipilih untuk pembelian kredit (hutang)");
      return false;
    }
    if (paymentMethod === "kredit" && !dueDate) {
      toast.error("Tanggal jatuh tempo wajib diisi untuk pembelian kredit");
      return false;
    }
    setSubmitting(true);
    try {
      await purchaseModel.createWithNota({
        // Backend (Model B) selalu bekerja dalam satuan dasar produk:
        // quantity = qty yang diketik × faktor konversi satuan beli, dan
        // unit_cost dikembalikan ke harga-per-satuan-dasar (harga per
        // karung / isi karung) supaya HPP rata-rata tertimbang tetap benar.
        items: items.map((i) => {
          const conv = conversionOf(i);
          const qty = parseFloat(i.purchase_qty) || 0;
          const costPerPurchaseUnit = parseFloat(i.unit_cost) || 0;
          return {
            product_id: i.product_id,
            quantity: Number((qty * conv).toFixed(3)),
            unit_cost: Number((costPerPurchaseUnit / conv).toFixed(2)),
            expiry_date: i.expiry_date || null,
          };
        }),
        supplier_id: supplierId || null,
        supplier_name: supplierName,
        purchase_date: purchaseDate,
        notes,
        notaFile,
        payment_method: paymentMethod,
        due_date: paymentMethod === "kredit" ? dueDate : null,
      });
      toast.success(
        paymentMethod === "kredit"
          ? "Pembelian kredit dicatat, stok diperbarui & hutang dibuat"
          : "Pembelian berhasil dicatat, stok diperbarui",
      );
      setItems([]);
      setSupplierId("");
      setSupplierName("");
      setNotes("");
      setNotaFileState(null);
      setPaymentMethod("tunai");
      setDueDate(defaultDueDate());
      onSuccess();
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  return {
    items,
    addItem,
    updateItem,
    updatePurchaseUnit,
    conversionOf,
    baseQtyOf,
    removeItem,
    totalCost,
    totalQty,
    supplierId,
    setSupplierId,
    supplierName,
    setSupplierName,
    purchaseDate,
    setPurchaseDate,
    notes,
    setNotes,
    notaFile,
    setNotaFile,
    paymentMethod,
    setPaymentMethod,
    dueDate,
    setDueDate,
    submitting,
    submit,
  };
}
