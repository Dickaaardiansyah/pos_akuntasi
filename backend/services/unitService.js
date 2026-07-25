// services/unitService.js
// ─────────────────────────────────────────────────────────────────────────────
// SERVICE LAYER — aturan bisnis satuan (units): nama wajib diisi. Kolom
// `name` bertipe UNIQUE dengan collation case-insensitive (utf8mb4_unicode_ci)
// sehingga "PCS" dan "pcs" otomatis dianggap satuan yang sama.
//
// createUnit() didesain idempotent (mengembalikan data yang sudah ada kalau
// sudah pernah dibuat) supaya kombobox "cari atau buat satuan baru" di form
// Produk/Kategori bisa langsung dipakai tanpa perlu cek dulu apakah satuan
// itu sudah ada.
// ─────────────────────────────────────────────────────────────────────────────
const unitModel = require("../models/unitModel");
const { ValidationError } = require("./productService");

const unitService = {
  listUnits() {
    return unitModel.findAll();
  },

  async createUnit({ name }) {
    const trimmed = (name || "").trim();
    if (!trimmed) throw new ValidationError("Nama satuan wajib diisi");
    if (trimmed.length > 50)
      throw new ValidationError("Nama satuan maksimal 50 karakter");

    const existing = await unitModel.findByName(trimmed);
    if (existing) return existing;

    const result = await unitModel.create(trimmed);
    return unitModel.findById(result.insertId);
  },
};

module.exports = { unitService };
