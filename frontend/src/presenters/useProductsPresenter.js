// src/presenters/useProductsPresenter.js
import { useState, useEffect, useCallback, useRef } from "react";
import toast from "react-hot-toast";
import { productModel } from "../models/productModel";

export const EMPTY_PRODUCT_FORM = {
  barcode: "", name: "", description: "", category_id: "",
  price: "", cost_price: "", stock: "", min_stock: 5, unit: "pcs", is_active: 1,
};

// Format: 889 + 10 digit timestamp (desimal detik) + 3 digit random.
function generateBarcodeCode() {
  const ts = Math.floor(Date.now() / 100).toString().slice(-10);
  const rand = String(Math.floor(Math.random() * 1000)).padStart(3, "0");
  return `889${ts}${rand}`;
}

export function useProductsPresenter() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterLowStock, setFilterLowStock] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([productModel.list(), productModel.listCategories()]);
      setProducts(prodRes.data);
      setCategories(catRes.data);
    } catch {
      toast.error("Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = products.filter((p) => {
    if (search && !p.name.toLowerCase().includes(search.toLowerCase()) && !(p.barcode || "").includes(search)) return false;
    if (filterCategory && p.category_id != filterCategory) return false;
    if (filterLowStock && p.stock > p.min_stock) return false;
    return true;
  });

  async function deleteProduct(product) {
    if (!confirm(`Hapus produk "${product.name}"?`)) return;
    try {
      await productModel.remove(product.id);
      toast.success("Produk dihapus");
      load();
    } catch (e) {
      toast.error(e.message);
    }
  }

  async function updateStock(product, { quantity, type, notes }) {
    if (!quantity || isNaN(quantity)) { toast.error("Jumlah tidak valid"); return false; }
    try {
      await productModel.updateStock(product.id, { quantity: parseInt(quantity), type, notes });
      toast.success("Stok diperbarui");
      load();
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    }
  }

  return {
    products, categories, loading, filtered,
    search, setSearch, filterCategory, setFilterCategory, filterLowStock, setFilterLowStock,
    reload: load, deleteProduct, updateStock,
  };
}

/**
 * Presenter form tambah/edit produk — dipisah dari daftar produk karena
 * dipakai di dalam modal tersendiri dan punya siklus hidup sendiri
 * (termasuk pengecekan duplikasi barcode secara real-time).
 */
export function useProductFormPresenter(editProduct, onSuccess, onClose) {
  const [form, setForm] = useState(editProduct ? { ...editProduct } : EMPTY_PRODUCT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [isGenerated, setIsGenerated] = useState(false);
  const [barcodeStatus, setBarcodeStatus] = useState("idle"); // idle|checking|ok|duplicate|error
  const debounceRef = useRef(null);

  useEffect(() => {
    const barcode = form.barcode;
    if (!barcode || barcode.trim().length < 3) { setBarcodeStatus("idle"); return; }

    setBarcodeStatus("checking");
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await productModel.getByBarcode(barcode.trim());
        setBarcodeStatus(res.data?.id && res.data.id === (editProduct?.id ?? null) ? "ok" : "duplicate");
      } catch (e) {
        setBarcodeStatus(e.message?.includes("404") || e.message?.includes("tidak ditemukan") ? "ok" : "error");
      }
    }, 500);
    return () => clearTimeout(debounceRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.barcode]);

  function setField(name, value) {
    setForm((f) => ({ ...f, [name]: value }));
    if (name === "barcode") setIsGenerated(false);
  }

  async function generateBarcode() {
    let code = generateBarcodeCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        await productModel.getByBarcode(code);
        code = generateBarcodeCode();
      } catch {
        break; // 404 → barcode bebas dipakai
      }
    }
    setForm((f) => ({ ...f, barcode: code }));
    setIsGenerated(true);
    toast.success("Barcode otomatis berhasil di-generate", { duration: 2000 });
  }

  async function submit() {
    if (!form.barcode || !form.name || !form.price) { toast.error("Barcode, nama, dan harga wajib diisi"); return; }
    if (barcodeStatus === "duplicate") { toast.error("Barcode sudah digunakan produk lain, silakan ganti atau generate ulang"); return; }
    if (barcodeStatus === "checking") { toast.error("Tunggu sebentar, sedang memeriksa barcode..."); return; }

    setSubmitting(true);
    try {
      if (editProduct) {
        await productModel.update(editProduct.id, form);
        toast.success("Produk berhasil diperbarui");
      } else {
        await productModel.create(form);
        toast.success("Produk berhasil ditambahkan");
      }
      onSuccess();
      onClose();
    } catch (e) {
      toast.error(e.message?.toLowerCase().includes("barcode") ? "Barcode sudah digunakan — coba generate ulang" : e.message);
    } finally {
      setSubmitting(false);
    }
  }

  return { form, setField, submitting, isGenerated, barcodeStatus, generateBarcode, submit };
}
