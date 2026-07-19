// routes/transaction.routes.js
const express = require("express");
const router = express.Router();
const transactionController = require("../controllers/transactionController");

router.post("/transactions", transactionController.createTransaction);
router.get("/transactions", transactionController.getAllTransactions);
router.get("/transactions/:id", transactionController.getTransactionById);

router.get("/reports/sales", transactionController.getSalesReport);
router.get(
  "/reports/product-profit",
  transactionController.getProductProfitReport,
);
router.get("/dashboard/summary", transactionController.getDashboardSummary);

module.exports = router;
