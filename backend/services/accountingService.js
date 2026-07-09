// services/accountingService.js
// ─────────────────────────────────────────────────────────────────────────────
// SERVICE LAYER — modul akuntansi baru.
//
// Menyusun Laporan Laba Rugi (Income Statement) lengkap dengan HPP (COGS),
// biaya operasional, laba kotor, laba operasional, pajak, laba bersih, serta
// rasio-rasio keuangan lanjutan (margin, rasio biaya, perputaran persediaan,
// dan estimasi titik impas / break-even point).
// ─────────────────────────────────────────────────────────────────────────────
const accountingModel = require("../models/accountingModel");
const transactionModel = require("../models/transactionModel");
const productModel = require("../models/productModel");
const settingModel = require("../models/settingModel");
const { ValidationError, NotFoundError } = require("./productService");
const { defaultDateRange } = require("./transactionService");

const EXPENSE_CATEGORIES = [
  { id: "sewa", label: "Sewa Tempat" },
  { id: "gaji", label: "Gaji Karyawan" },
  { id: "listrik_air", label: "Listrik & Air" },
  { id: "pemasaran", label: "Pemasaran/Promosi" },
  { id: "transportasi", label: "Transportasi/Logistik" },
  { id: "perawatan", label: "Perawatan & Perbaikan" },
  { id: "administrasi", label: "Administrasi & ATK" },
  { id: "lainnya", label: "Lainnya" },
];

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function percentage(part, whole) {
  const w = Number(whole) || 0;
  if (w === 0) return 0;
  return round2((Number(part) / w) * 100);
}

async function readTaxSettings() {
  const rows = await settingModel.findAllSettings();
  const map = {};
  rows.forEach((r) => { map[r.key] = r.value; });
  return {
    enabled: map.tax_enabled === "true",
    rate: parseFloat(map.tax_rate || "0") || 0,
  };
}

const accountingService = {
  expenseCategories() {
    return EXPENSE_CATEGORIES;
  },

  listExpenses(filters) {
    return accountingModel.findExpenses(filters);
  },

  async createExpense(payload) {
    const { expense_date, category, description, amount } = payload;
    if (!expense_date || !category || !amount) {
      throw new ValidationError("Tanggal, kategori, dan jumlah biaya wajib diisi");
    }
    if (Number(amount) <= 0) throw new ValidationError("Jumlah biaya harus lebih dari 0");

    const result = await accountingModel.createExpense({
      expenseDate: expense_date, category, description, amount, recordedBy: payload.recorded_by,
    });
    return accountingModel.findExpenseById(result.insertId);
  },

  async updateExpense(id, payload) {
    const existing = await accountingModel.findExpenseById(id);
    if (!existing) throw new NotFoundError("Data biaya tidak ditemukan");
    await accountingModel.updateExpense(id, existing, {
      expenseDate: payload.expense_date, category: payload.category,
      description: payload.description, amount: payload.amount,
    });
    return accountingModel.findExpenseById(id);
  },

  async deleteExpense(id) {
    const existing = await accountingModel.findExpenseById(id);
    if (!existing) throw new NotFoundError("Data biaya tidak ditemukan");
    await accountingModel.deleteExpense(id);
  },

  /**
   * Menyusun Laporan Laba Rugi (Income Statement) untuk satu periode.
   *
   *   Pendapatan Bersih (Net Sales)      = total transaksi setelah diskon
   *   (–) Harga Pokok Penjualan (HPP)    = Σ (harga modal × qty terjual)
   *   = Laba Kotor (Gross Profit)
   *   (–) Beban Operasional              = Σ biaya operasional periode berjalan
   *   = Laba Operasional (Operating Profit / EBIT)
   *   (–) Pajak Penghasilan              = Laba Operasional × tarif pajak (jika aktif)
   *   = Laba Bersih (Net Profit)
   */
  async incomeStatement({ start_date, end_date }) {
    const { startDate, endDate } = defaultDateRange(start_date, end_date);

    const [salesSummary, cogsRow, expenseTotalRow, expensesByCategory, inventory, tax] = await Promise.all([
      transactionModel.salesSummary(startDate, endDate),
      transactionModel.costOfGoodsSold(startDate, endDate),
      accountingModel.totalExpensesInPeriod(startDate, endDate),
      accountingModel.expensesGroupedByCategory(startDate, endDate),
      productModel.sumInventoryValue(),
      readTaxSettings(),
    ]);

    const netSales = Number(salesSummary?.total_revenue || 0);
    const grossSales = netSales + Number(salesSummary?.total_discount || 0);
    const cogs = Number(cogsRow?.total_cogs || 0);
    const grossProfit = netSales - cogs;

    const operatingExpenses = Number(expenseTotalRow?.total_expenses || 0);
    const operatingProfit = grossProfit - operatingExpenses;

    const taxRate = tax.enabled ? tax.rate : 0;
    const taxAmount = operatingProfit > 0 ? round2(operatingProfit * (taxRate / 100)) : 0;
    const netProfit = operatingProfit - taxAmount;

    // ── Rasio & analisis lanjutan ──────────────────────────────────────────
    const grossProfitMarginPct = percentage(grossProfit, netSales);
    const operatingProfitMarginPct = percentage(operatingProfit, netSales);
    const netProfitMarginPct = percentage(netProfit, netSales);
    const cogsRatioPct = percentage(cogs, netSales);
    const operatingExpenseRatioPct = percentage(operatingExpenses, netSales);

    // Perputaran persediaan (Inventory Turnover) — mengukur berapa kali nilai
    // persediaan "berputar" menjadi penjualan selama periode berjalan.
    // Menggunakan nilai persediaan akhir (posisi saat ini) sebagai pendekatan
    // karena sistem tidak menyimpan snapshot nilai persediaan di awal periode.
    const endingInventoryAtCost = Number(inventory?.inventory_value_at_cost || 0);
    const inventoryTurnoverRatio = endingInventoryAtCost > 0 ? round2(cogs / endingInventoryAtCost) : null;

    // Titik Impas (Break-Even Point) — pendekatan sederhana dengan menganggap
    // seluruh beban operasional periode berjalan sebagai biaya tetap (fixed cost)
    // dan margin kontribusi = margin laba kotor.
    const contributionMarginRatio = netSales > 0 ? grossProfit / netSales : 0;
    const breakEvenRevenue = contributionMarginRatio > 0 ? round2(operatingExpenses / contributionMarginRatio) : null;

    return {
      period: { startDate, endDate },
      revenue: {
        gross_sales: round2(grossSales),
        total_discount: round2(Number(salesSummary?.total_discount || 0)),
        net_sales: round2(netSales),
        total_transactions: Number(salesSummary?.total_transactions || 0),
      },
      cost_of_goods_sold: {
        total_cogs: round2(cogs),
        units_sold: Number(cogsRow?.total_units_sold || 0),
      },
      gross_profit: round2(grossProfit),
      operating_expenses: {
        total: round2(operatingExpenses),
        by_category: expensesByCategory.map((e) => ({ ...e, total: round2(e.total) })),
      },
      operating_profit: round2(operatingProfit),
      tax: { enabled: tax.enabled, rate_percent: taxRate, amount: taxAmount },
      net_profit: round2(netProfit),
      ratios: {
        gross_profit_margin_percent: grossProfitMarginPct,
        operating_profit_margin_percent: operatingProfitMarginPct,
        net_profit_margin_percent: netProfitMarginPct,
        cogs_ratio_percent: cogsRatioPct,
        operating_expense_ratio_percent: operatingExpenseRatioPct,
      },
      inventory: {
        ending_inventory_at_cost: round2(endingInventoryAtCost),
        ending_inventory_at_retail: round2(Number(inventory?.inventory_value_at_retail || 0)),
        total_units_in_stock: Number(inventory?.total_units || 0),
        inventory_turnover_ratio: inventoryTurnoverRatio,
      },
      break_even_analysis: {
        contribution_margin_ratio_percent: round2(contributionMarginRatio * 100),
        estimated_break_even_revenue: breakEvenRevenue,
      },
    };
  },

  async monthlyTrend() {
    const rows = await accountingModel.monthlyGrossProfitTrend();
    return rows.map((r) => {
      const revenue = Number(r.revenue || 0);
      const cogs = Number(r.cogs || 0);
      const grossProfit = revenue - cogs;
      return {
        month: r.month,
        revenue: round2(revenue),
        cogs: round2(cogs),
        gross_profit: round2(grossProfit),
        gross_profit_margin_percent: percentage(grossProfit, revenue),
      };
    });
  },
};

module.exports = accountingService;
