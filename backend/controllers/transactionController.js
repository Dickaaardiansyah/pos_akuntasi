// controllers/transactionController.js
const { asyncHandler } = require("./_helpers");
const { transactionService } = require("../services/transactionService");

exports.createTransaction = asyncHandler(async (req, res) => {
  const result = await transactionService.checkout(req.body);
  res
    .status(201)
    .json({ success: true, data: result, message: "Transaksi berhasil" });
});

exports.getAllTransactions = asyncHandler(async (req, res) => {
  const result = await transactionService.list(req.query);
  res.json({ success: true, ...result });
});

exports.getTransactionById = asyncHandler(async (req, res) => {
  const detail = await transactionService.getDetail(req.params.id);
  res.json({ success: true, data: detail });
});

exports.getSalesReport = asyncHandler(async (req, res) => {
  const report = await transactionService.salesReport(req.query);
  res.json({ success: true, data: report });
});

exports.getProductProfitReport = asyncHandler(async (req, res) => {
  const report = await transactionService.productProfitReport(req.query);
  res.json({ success: true, data: report });
});

exports.getDashboardSummary = asyncHandler(async (req, res) => {
  const summary = await transactionService.dashboardSummary();
  res.json({ success: true, data: summary });
});
