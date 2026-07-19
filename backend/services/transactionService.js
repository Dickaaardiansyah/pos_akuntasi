// services/transactionService.js
// ─────────────────────────────────────────────────────────────────────────────
// SERVICE LAYER — proses checkout kasir, riwayat transaksi, dan laporan
// penjualan. Semua perhitungan agregat (total, rata-rata, dsb.) hidup di sini,
// bukan di controller ataupun model.
// ─────────────────────────────────────────────────────────────────────────────
const transactionModel = require("../models/transactionModel");
const { ValidationError, NotFoundError } = require("./productService");
const journalService = require("./journalService");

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
    startDate:
      startDate ||
      new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0],
    endDate: endDate || new Date().toISOString().split("T")[0],
  };
}

const transactionService = {
  async checkout(payload) {
    const {
      items,
      payment_method,
      payment_amount,
      customer_name,
      cashier_name,
      discount_amount,
      notes,
    } = payload;
    if (!items || items.length === 0)
      throw new ValidationError("Tidak ada produk dalam transaksi");

    try {
      const sale = await transactionModel.createSale({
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

      // Posting jurnal otomatis (Dr Kas/Bank + Diskon, Cr Penjualan; Dr HPP, Cr
      // Persediaan). Best-effort — kegagalan di sini TIDAK membatalkan
      // transaksi penjualan yang sudah tersimpan (lihat catatan desain di
      // services/journalService.js).
      try {
        await journalService.postSaleJournal(sale);
      } catch (journalError) {
        console.error("Gagal posting jurnal penjualan:", journalError.message);
      }

      return sale;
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
      startDate: start_date,
      endDate: end_date,
      paymentMethod: payment_method,
      limit: parsedLimit,
      offset,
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
    const [salesData, topProducts, categoryRevenue, summary, itemsSummary] =
      await Promise.all([
        transactionModel.salesGroupedByPeriod(period, startDate, endDate),
        transactionModel.topProducts(startDate, endDate),
        transactionModel.revenueByCategory(startDate, endDate),
        transactionModel.salesSummary(startDate, endDate),
        transactionModel.itemsQtySummary(startDate, endDate),
      ]);

    const totalTransactions = Number(summary?.total_transactions || 0);
    const totalItemsQty = Number(itemsSummary?.total_items_qty || 0);
    const avgItemsPerTransaction =
      totalTransactions > 0 ? totalItemsQty / totalTransactions : 0;

    return {
      summary: {
        ...summary,
        avg_items_per_transaction: avgItemsPerTransaction,
      },
      salesData,
      topProducts,
      categoryRevenue,
      startDate,
      endDate,
      period,
    };
  },

  /**
   * Laba per Produk — keuntungan (pendapatan - HPP) tiap produk yang terjual
   * dalam suatu periode. HPP memakai harga modal (harga beli dari supplier)
   * yang tersimpan di setiap item transaksi, jadi produk dengan margin tipis
   * atau bahkan rugi (mis. karena harga modal naik) bisa langsung terlihat.
   */
  async productProfitReport({ start_date, end_date }) {
    const { startDate, endDate } = defaultDateRange(start_date, end_date);
    const rows = await transactionModel.profitByProduct(startDate, endDate);

    const items = rows.map((p) => {
      const revenue = Number(p.total_revenue || 0);
      const cogs = Number(p.total_cogs || 0);
      const profit = Number(p.total_profit || 0);
      return {
        product_id: p.product_id,
        name: p.name,
        barcode: p.barcode,
        category: p.category,
        total_qty: Number(p.total_qty || 0),
        total_revenue: revenue,
        total_cogs: cogs,
        total_profit: profit,
        margin_percent:
          revenue > 0 ? Math.round((profit / revenue) * 10000) / 100 : 0,
      };
    });

    const summary = items.reduce(
      (acc, p) => {
        acc.total_qty += p.total_qty;
        acc.total_revenue += p.total_revenue;
        acc.total_cogs += p.total_cogs;
        acc.total_profit += p.total_profit;
        return acc;
      },
      { total_qty: 0, total_revenue: 0, total_cogs: 0, total_profit: 0 },
    );
    summary.margin_percent =
      summary.total_revenue > 0
        ? Math.round((summary.total_profit / summary.total_revenue) * 10000) /
          100
        : 0;
    summary.total_products = items.length;

    return { startDate, endDate, summary, items };
  },

  async dashboardSummary() {
    const [today, yesterday, thisMonth, last7Days, lowStock, totalProducts] =
      await Promise.all([
        transactionModel.dashboardToday(),
        transactionModel.dashboardYesterday(),
        transactionModel.dashboardThisMonth(),
        transactionModel.dashboardLast7Days(),
        require("../models/productModel").findAll({ lowStockOnly: true }),
        require("../models/productModel").findAll({}),
      ]);

    const toSafe = (row) => ({
      tx_count: Number(row?.tx_count || 0),
      revenue: Number(row?.revenue || 0),
    });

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

module.exports = {
  transactionService,
  defaultDateRange,
  toLocalDatetime,
  generateTransactionCode,
};
