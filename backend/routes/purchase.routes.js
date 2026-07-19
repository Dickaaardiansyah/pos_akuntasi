// routes/purchase.routes.js
const express = require("express");
const router = express.Router();
const purchaseController = require("../controllers/purchaseController");
const uploadNota = require("../middleware/uploadNota");

router.get("/suppliers", purchaseController.getAllSuppliers);
router.post("/suppliers", purchaseController.createSupplier);
router.put("/suppliers/:id", purchaseController.updateSupplier);
router.delete("/suppliers/:id", purchaseController.deleteSupplier);

// uploadNota: field "nota" bersifat opsional, request tetap jalan tanpa file
router.post("/purchases", uploadNota, purchaseController.createPurchase);
router.get("/purchases/report", purchaseController.getPurchaseReport);
router.get("/purchases/report/expired", purchaseController.getExpiredReport);
router.get("/purchases/dashboard", purchaseController.getPurchaseDashboard);
router.get("/purchases", purchaseController.getAllPurchases);
router.get("/purchases/:id", purchaseController.getPurchaseById);
router.delete("/purchases/:id", purchaseController.deletePurchase);

module.exports = router;
