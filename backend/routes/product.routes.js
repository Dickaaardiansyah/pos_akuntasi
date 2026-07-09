// routes/product.routes.js
const express = require("express");
const router = express.Router();
const productController = require("../controllers/productController");

router.get("/products", productController.getAllProducts);
router.get("/products/barcode/:barcode", productController.getProductByBarcode);
router.get("/products/:id", productController.getProductById);
router.post("/products", productController.createProduct);
router.put("/products/:id", productController.updateProduct);
router.delete("/products/:id", productController.deleteProduct);
router.put("/products/:id/stock", productController.updateStock);
router.get("/products/:id/stock-history", productController.getStockHistory);

router.get("/categories", productController.getAllCategories);
router.post("/categories", productController.createCategory);

module.exports = router;
