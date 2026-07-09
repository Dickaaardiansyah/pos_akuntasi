// routes/purchase.routes.js
const express = require("express");
const router = express.Router();
const purchaseController = require("../controllers/purchaseController");

router.get("/suppliers", purchaseController.getAllSuppliers);
router.post("/suppliers", purchaseController.createSupplier);
router.put("/suppliers/:id", purchaseController.updateSupplier);
router.delete("/suppliers/:id", purchaseController.deleteSupplier);

router.post("/purchases", purchaseController.createPurchase);
router.get("/purchases/report", purchaseController.getPurchaseReport);
router.get("/purchases/dashboard", purchaseController.getPurchaseDashboard);
router.get("/purchases", purchaseController.getAllPurchases);
router.get("/purchases/:id", purchaseController.getPurchaseById);
router.delete("/purchases/:id", purchaseController.deletePurchase);

module.exports = router;
