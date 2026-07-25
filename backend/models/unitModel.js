// models/unitModel.js
// ─────────────────────────────────────────────────────────────────────────────
// MODEL LAYER — satuan (units) master data. Query mentah saja; aturan bisnis
// (nama wajib, dsb.) hidup di services/unitService.js.
// ─────────────────────────────────────────────────────────────────────────────
const { query, queryOne, insert } = require("../config/database");

const unitModel = {
  findAll() {
    return query("SELECT * FROM units ORDER BY name ASC");
  },

  findByName(name) {
    return queryOne("SELECT * FROM units WHERE name = ?", [name]);
  },

  findById(id) {
    return queryOne("SELECT * FROM units WHERE id = ?", [id]);
  },

  create(name) {
    return insert("INSERT INTO units (name) VALUES (?)", [name]);
  },

  // ─── Satuan tambahan per produk (konversi) ─────────────────────────────
  findByProductId(productId) {
    return query(
      `SELECT pu.id, pu.product_id, pu.unit_id, pu.conversion_qty, u.name AS unit_name
       FROM product_units pu JOIN units u ON pu.unit_id = u.id
       WHERE pu.product_id = ? ORDER BY pu.id ASC`,
      [productId],
    );
  },

  deleteByProductId(productId, conn) {
    const sql = "DELETE FROM product_units WHERE product_id = ?";
    if (conn) return conn.execute(sql, [productId]);
    return query(sql, [productId]);
  },

  insertProductUnit({ productId, unitId, conversionQty }, conn) {
    const sql =
      "INSERT INTO product_units (product_id, unit_id, conversion_qty) VALUES (?, ?, ?)";
    const params = [productId, unitId, conversionQty];
    if (conn) return conn.execute(sql, params);
    return insert(sql, params);
  },
};

module.exports = unitModel;
