// services/transactionService.js
// ─────────────────────────────────────────────────────────────────────────────
// SERVICE LAYER — proses checkout kasir, riwayat transaksi, dan laporan
// penjualan. Semua perhitungan agregat (total, rata-rata, dsb.) hidup di sini,
// bukan di controller ataupun model.
// ─────────────────────────────────────────────────────────────────────────────
const transactionModel = require("../models/transactionModel");
const { ValidationError, NotFoundError } = require("./productService");

// Waktu lokal server (bukan UTC) — supaya DATE(created_at) konsisten dengan CURDATE() MySQL.
function toLocalDatetime(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function generateTransactionCode() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return `TRX${date}${rand}`;
}

function defaultDateRange(startDate, endDate) {
  return {
    startDate: startDate || new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0],
    endDate: endDate || new Date().toISOString().split("T")[0],
  };
}

const transactionService = {
  async checkout(payload) {
    const { items, payment_method, payment_amount, customer_name, cashier_name, discount_amount, notes } = payload;
    if (!items || items.length === 0) throw new ValidationError("Tidak ada produk dalam transaksi");

    try {
      return await transactionModel.createSale({
        items,
        paymentMethod: payment_method,
        paymentAmount: payment_amount,
        customerName: customer_name,
        cashierName: cashier_name,
        discountAmount: discount_amount,
        notes,
        transactionCode: generateTransactionCode(),
        occurredAt: toLocalDatetime(),
      });
    } catch (e) {
      // Pesan yang berkaitan dengan stok/pembayaran adalah kesalahan pengguna (400)
      e.status = /tidak|kurang/i.test(e.message) ? 400 : 500;
      throw e;
    }
  },

  async list({ start_date, end_date, limit = 50, page = 1, payment_method }) {
    const parsedLimit = parseInt(limit);
    const parsedPage = parseInt(page);
    const offset = (parsedPage - 1) * parsedLimit;
    const { total, rows } = await transactionModel.findAll({
      startDate: start_date, endDate: end_date, paymentMethod: payment_method,
      limit: parsedLimit, offset,
    });
    return { data: rows, total, page: parsedPage, limit: parsedLimit };
  },

  async getDetail(id) {
    const tx = await transactionModel.findById(id);
    if (!tx) throw new NotFoundError("Transaksi tidak ditemukan");
    const items = await transactionModel.findItemsByTransactionId(id);
    return { ...tx, items };
  },

  async salesReport({ period = "daily", start_date, end_date }) {
    const { startDate, endDate } = defaultDateRange(start_date, end_date);
    const [salesData, topProducts, categoryRevenue, summary] = await Promise.all([
      transactionModel.salesGroupedByPeriod(period, startDate, endDate),
      transactionModel.topProducts(startDate, endDate),
      transactionModel.revenueByCategory(startDate, endDate),
      transactionModel.salesSummary(startDate, endDate),
    ]);
    return { summary, salesData, topProducts, categoryRevenue, startDate, endDate, period };
  },

  async dashboardSummary() {
    const [today, yesterday, thisMonth, last7Days, lowStock, totalProducts] = await Promise.all([
      transactionModel.dashboardToday(),
      transactionModel.dashboardYesterday(),
      transactionModel.dashboardThisMonth(),
      transactionModel.dashboardLast7Days(),
      require("../models/productModel").findAll({ lowStockOnly: true }),
      require("../models/productModel").findAll({}),
    ]);

    const toSafe = (row) => ({ tx_count: Number(row?.tx_count || 0), revenue: Number(row?.revenue || 0) });

    return {
      today: toSafe(today),
      yesterday: toSafe(yesterday),
      thisMonth: toSafe(thisMonth),
      last7Days: last7Days || [],
      lowStockCount: lowStock.length,
      totalProducts: totalProducts.length,
    };
  },
};

module.exports = { transactionService, defaultDateRange, toLocalDatetime, generateTransactionCode };
