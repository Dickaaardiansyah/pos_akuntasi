// routes/accounting.routes.js
// Modul akuntansi baru: biaya operasional & Laporan Laba Rugi.
const express = require("express");
const router = express.Router();
const accountingController = require("../controllers/accountingController");

router.get(
  "/accounting/expense-categories",
  accountingController.getExpenseCategories,
);
router.get("/accounting/expenses", accountingController.getExpenses);
router.post("/accounting/expenses", accountingController.createExpense);
router.put("/accounting/expenses/:id", accountingController.updateExpense);
router.delete("/accounting/expenses/:id", accountingController.deleteExpense);

router.get(
  "/accounting/income-statement",
  accountingController.getIncomeStatement,
);
router.get(
  "/accounting/income-statement/multi-year",
  accountingController.getMultiYearIncomeStatement,
);
router.get(
  "/accounting/income-statement/quarterly",
  accountingController.getQuarterlyIncomeStatement,
);
router.get(
  "/accounting/income-statement/multi-period",
  accountingController.getMultiPeriodIncomeStatement,
);
router.get(
  "/accounting/income-statement/comparison",
  accountingController.getComparisonIncomeStatement,
);
router.get("/accounting/monthly-trend", accountingController.getMonthlyTrend);

module.exports = router;
