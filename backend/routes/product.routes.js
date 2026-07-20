// routes/product.routes.js
const express = require("express");
const router = express.Router();
const productController = require("../controllers/productController");
const { authorize } = require("../middleware/auth");

// Kasir butuh baca produk untuk transaksi kasir, jadi GET dibuka untuk semua
// role yang sudah login. Perubahan data produk (tambah/edit/hapus/stok)
// khusus admin.
router.get("/products", productController.getAllProducts);
router.get("/products/barcode/:barcode", productController.getProductByBarcode);
router.get("/products/:id", productController.getProductById);
router.post("/products", authorize("admin"), productController.createProduct);
router.put(
  "/products/:id",
  authorize("admin"),
  productController.updateProduct,
);
router.delete(
  "/products/:id",
  authorize("admin"),
  productController.deleteProduct,
);
router.put(
  "/products/:id/stock",
  authorize("admin"),
  productController.updateStock,
);
router.get(
  "/products/:id/stock-history",
  authorize("admin"),
  productController.getStockHistory,
);

router.get("/categories", productController.getAllCategories);
router.post(
  "/categories",
  authorize("admin"),
  productController.createCategory,
);

module.exports = router;
