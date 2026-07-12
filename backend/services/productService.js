// services/productService.js
// ─────────────────────────────────────────────────────────────────────────────
// SERVICE LAYER — aturan bisnis produk & kategori: validasi, kombinasi query,
// dan penerapan hukum-hukum sederhana (mis. barcode harus unik, stok tidak
// boleh minus). Controller memanggil service, service memanggil model.
// ─────────────────────────────────────────────────────────────────────────────
const productModel = require("../models/productModel");

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}
class NotFoundError extends Error {
  constructor(message) {
    super(message);
    this.status = 404;
  }
}

const productService = {
  listProducts({ category, search, low_stock }) {
    return productModel.findAll({
      categoryId: category,
      search,
      lowStockOnly: low_stock === "true",
    });
  },

  async getByBarcode(barcode) {
    const product = await productModel.findByBarcode(barcode);
    if (!product) throw new NotFoundError("Produk tidak ditemukan");
    return product;
  },

  async getById(id) {
    const product = await productModel.findById(id);
    if (!product) throw new NotFoundError("Produk tidak ditemukan");
    return product;
  },

  async createProduct(payload) {
    const { barcode, name, price } = payload;
    if (!barcode || !name || !price)
      throw new ValidationError("Barcode, nama, dan harga wajib diisi");

    const duplicate = await productModel.existsByBarcode(barcode);
    if (duplicate) throw new ValidationError("Barcode sudah digunakan");

    const result = await productModel.create({
      barcode,
      name,
      description: payload.description,
      categoryId: payload.category_id,
      price: payload.price,
      costPrice: payload.cost_price,
      stock: payload.stock,
      minStock: payload.min_stock,
      unit: payload.unit,
    });

    const initialStock = Number(payload.stock) || 0;
    if (initialStock > 0) {
      await productModel.addStockHistory({
        productId: result.insertId,
        type: "in",
        quantity: initialStock,
        previousStock: 0,
        newStock: initialStock,
        reference: "initial",
        notes: "Stok awal",
      });
    }
    return productModel.findByIdRaw(result.insertId);
  },

  async updateProduct(id, payload) {
    const existing = await productModel.findByIdRaw(id);
    if (!existing) throw new NotFoundError("Produk tidak ditemukan");

    await productModel.update(id, existing, {
      barcode: payload.barcode,
      name: payload.name,
      description: payload.description,
      categoryId:
        payload.category_id !== undefined ? payload.category_id : undefined,
      price: payload.price,
      costPrice: payload.cost_price,
      minStock: payload.min_stock,
      unit: payload.unit,
      isActive: payload.is_active,
    });
    return productModel.findByIdRaw(id);
  },

  async updateStock(id, { quantity, type, notes, recorded_by }) {
    const product = await productModel.findByIdRaw(id);
    if (!product) throw new NotFoundError("Produk tidak ditemukan");

    let newStock;
    if (type === "adjustment") newStock = quantity;
    else if (type === "in") newStock = product.stock + quantity;
    else if (type === "out") {
      newStock = product.stock - quantity;
      if (newStock < 0) throw new ValidationError("Stok tidak mencukupi");
    } else {
      throw new ValidationError("Jenis perubahan stok tidak valid");
    }

    await productModel.updateStockValue(id, newStock);
    await productModel.addStockHistory({
      productId: id,
      type,
      quantity,
      previousStock: product.stock,
      newStock,
      notes,
      reference: "manual",
      createdBy: recorded_by || "Admin",
    });
    return productModel.findByIdRaw(id);
  },

  async deleteProduct(id) {
    const product = await productModel.findByIdRaw(id);
    if (!product) throw new NotFoundError("Produk tidak ditemukan");
    await productModel.softDelete(id);
  },

  getStockHistory(id) {
    return productModel.findStockHistory(id);
  },

  listCategories() {
    return productModel.findAllCategories();
  },

  async createCategory({ name, description }) {
    if (!name) throw new ValidationError("Nama kategori wajib diisi");
    const result = await productModel.createCategory(name, description);
    return productModel.findCategoryById(result.insertId);
  },
};

module.exports = { productService, ValidationError, NotFoundError };
