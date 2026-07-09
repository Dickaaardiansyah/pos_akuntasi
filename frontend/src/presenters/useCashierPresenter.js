// src/presenters/useCashierPresenter.js
// ─────────────────────────────────────────────────────────────────────────────
// PRESENTER LAYER — seluruh logika halaman Kasir: keranjang belanja, pencarian
// produk, proses pembayaran, dan pencetakan struk. View (Cashier.jsx) hanya
// merender apa yang presenter ini sediakan.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useRef, useEffect, useMemo } from "react";
import toast from "react-hot-toast";
import { productModel } from "../models/productModel";
import { transactionModel } from "../models/transactionModel";
import { settingsModel } from "../models/settingsModel";
import { printReceiptSmart } from "../utils/printReceipt";
import { usePrinterContext } from "../context/PrinterContext";

export const PAYMENT_METHODS = [
  { id: "cash", label: "Tunai" },
  { id: "debit", label: "Debit/Kredit" },
  { id: "qris", label: "QRIS" },
];

export function useCashierPresenter() {
  const [cart, setCart] = useState([]);
  const [barcode, setBarcode] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [allProducts, setAllProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [categories, setCategories] = useState([]);
  const [showPayment, setShowPayment] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [cashierName, setCashierName] = useState("Kasir");
  const [customerName, setCustomerName] = useState("");
  const [discount, setDiscount] = useState(0);
  const [loadingPayment, setLoadingPayment] = useState(false);
  const [lastReceipt, setLastReceipt] = useState(null);
  const [storeSettings, setStoreSettings] = useState({});

  const barcodeInputRef = useRef(null);

  const printer = usePrinterContext();

  useEffect(() => {
    productModel
      .list()
      .then((r) => setAllProducts(r.data))
      .catch(() => toast.error("Gagal memuat produk"));
    productModel
      .listCategories()
      .then((r) => setCategories(r.data))
      .catch(() => {});
    settingsModel
      .get()
      .then((r) => setStoreSettings(r.data || {}))
      .catch(() => {});
    barcodeInputRef.current?.focus();
    try {
      const auth = JSON.parse(localStorage.getItem("pos_auth") || "{}");
      if (auth?.user?.name) setCashierName(auth.user.name);
    } catch {}
  }, []);

  const filteredProducts = useMemo(() => {
    let result = allProducts;
    if (selectedCategory)
      result = result.filter((p) => p.category_id == selectedCategory);
    if (searchTerm) {
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (p.barcode || "").includes(searchTerm),
      );
    }
    return result;
  }, [allProducts, selectedCategory, searchTerm]);

  function addToCart(product) {
    if (product.stock <= 0) {
      toast.error(`Stok ${product.name} habis`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        if (existing.qty >= product.stock) {
          toast.error(`Stok ${product.name} tidak cukup`);
          return prev;
        }
        return prev.map((i) =>
          i.id === product.id ? { ...i, qty: i.qty + 1 } : i,
        );
      }
      return [...prev, { ...product, qty: 1 }];
    });
    toast.success(`${product.name} ditambahkan`, { duration: 1500 });
  }

  async function submitBarcode(e) {
    e.preventDefault();
    const code = barcode.trim();
    if (!code) return;
    try {
      const res = await productModel.getByBarcode(code);
      addToCart(res.data);
      barcodeInputRef.current?.classList.add("scanning");
      setTimeout(
        () => barcodeInputRef.current?.classList.remove("scanning"),
        500,
      );
    } catch {
      toast.error(`Produk barcode "${code}" tidak ditemukan`);
    } finally {
      setBarcode("");
    }
  }

  function changeQty(productId, delta) {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== productId) return item;
          const newQty = item.qty + delta;
          if (newQty <= 0) return null;
          if (newQty > item.stock) {
            toast.error("Stok tidak mencukupi");
            return item;
          }
          return { ...item, qty: newQty };
        })
        .filter(Boolean),
    );
  }

  function removeFromCart(productId) {
    setCart((prev) => prev.filter((i) => i.id !== productId));
  }

  function clearCart() {
    if (cart.length > 0 && confirm("Kosongkan keranjang?")) {
      setCart([]);
      setDiscount(0);
    }
  }

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const discountAmount = discount || 0;
  const total = subtotal - discountAmount;
  const change = parseFloat(paymentAmount || 0) - total;

  function openPaymentModal() {
    if (cart.length === 0) {
      toast.error("Keranjang kosong");
      return;
    }
    setPaymentAmount(
      paymentMethod === "cash" ? Math.ceil(total / 1000) * 1000 : total,
    );
    setShowPayment(true);
  }

  function selectPaymentMethod(id) {
    setPaymentMethod(id);
    setPaymentAmount(id === "cash" ? Math.ceil(total / 1000) * 1000 : total);
  }

  async function processPayment() {
    const paidAmount = parseFloat(paymentAmount);
    if (!paidAmount || paidAmount < total) {
      toast.error("Jumlah pembayaran kurang");
      return;
    }

    setLoadingPayment(true);
    try {
      const res = await transactionModel.checkout({
        items: cart.map((i) => ({ product_id: i.id, quantity: i.qty })),
        payment_method: paymentMethod,
        payment_amount: paidAmount,
        customer_name: customerName,
        cashier_name: cashierName,
        discount_amount: discountAmount,
      });

      setLastReceipt(res.data);
      setCart([]);
      setDiscount(0);
      setShowPayment(false);
      setPaymentAmount("");
      setCustomerName("");
      toast.success("Transaksi berhasil!");
    } catch (e) {
      toast.error(e.message || "Transaksi gagal");
    } finally {
      setLoadingPayment(false);
    }
  }

  async function printReceipt(transaction) {
    await printReceiptSmart(transaction, storeSettings, printer);
  }

  return {
    // data
    cart,
    barcode,
    searchTerm,
    filteredProducts,
    categories,
    selectedCategory,
    subtotal,
    discountAmount,
    total,
    change,
    discount,
    showPayment,
    paymentMethod,
    paymentAmount,
    cashierName,
    customerName,
    loadingPayment,
    lastReceipt,
    storeSettings,
    barcodeInputRef,
    printer,
    // setters
    setSearchTerm,
    setSelectedCategory,
    setBarcode,
    setDiscount,
    setCashierName,
    setCustomerName,
    setPaymentAmount,
    setShowPayment,
    setLastReceipt,
    // actions
    addToCart,
    submitBarcode,
    changeQty,
    removeFromCart,
    clearCart,
    openPaymentModal,
    selectPaymentMethod,
    processPayment,
    printReceipt,
  };
}
