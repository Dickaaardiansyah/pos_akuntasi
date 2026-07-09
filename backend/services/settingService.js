// services/settingService.js
// ─────────────────────────────────────────────────────────────────────────────
// SERVICE LAYER — pengaturan toko, autentikasi, manajemen user, dan ekspor CSV.
// ─────────────────────────────────────────────────────────────────────────────
const settingModel = require("../models/settingModel");
const { ValidationError, NotFoundError } = require("./productService");

class UnauthorizedError extends Error {
  constructor(message) {
    super(message);
    this.status = 401;
  }
}

function toBase64(value) {
  return Buffer.from(value).toString("base64");
}

function toCSV(rows) {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const escape = (val) => {
    if (val == null) return "";
    const str = String(val);
    return str.includes(",") || str.includes('"') ? `"${str.replace(/"/g, '""')}"` : str;
  };
  return [headers.join(","), ...rows.map((row) => headers.map((h) => escape(row[h])).join(","))].join("\n");
}

const settingService = {
  async getAllSettings() {
    const rows = await settingModel.findAllSettings();
    const settings = {};
    rows.forEach((r) => {
      try { settings[r.key] = JSON.parse(r.value); } catch { settings[r.key] = r.value; }
    });
    return settings;
  },

  async updateSettings(body) {
    for (const [key, value] of Object.entries(body)) {
      const val = typeof value === "object" ? JSON.stringify(value) : String(value);
      await settingModel.upsertSetting(key, val);
    }
  },

  listUsers() {
    return settingModel.findAllUsers();
  },

  async createUser({ name, username, password, role }) {
    if (!name || !username || !password) throw new ValidationError("Nama, username, dan password wajib diisi");
    const existing = await settingModel.findUserByUsername(username);
    if (existing) throw new ValidationError("Username sudah digunakan");
    const result = await settingModel.createUser({ name, username, hashedPassword: toBase64(password), role });
    return settingModel.findPublicUserById(result.insertId);
  },

  async updateUser(id, { name, role, is_active, password }) {
    const existing = await settingModel.findUserById(id);
    if (!existing) throw new NotFoundError("User tidak ditemukan");
    await settingModel.updateUser(id, existing, {
      name, role, isActive: is_active,
      hashedPassword: password ? toBase64(password) : undefined,
    });
    return settingModel.findPublicUserById(id);
  },

  async deleteUser(id) {
    const user = await settingModel.findUserById(id);
    if (!user) throw new NotFoundError("User tidak ditemukan");
    await settingModel.deactivateUser(id);
  },

  async login({ username, password }) {
    if (!username || !password) throw new ValidationError("Username dan password wajib diisi");
    const user = await settingModel.findActiveUserByUsername(username);
    if (!user || toBase64(password) !== user.password) throw new UnauthorizedError("Username atau password salah");

    await settingModel.touchLastLogin(user.id);
    const token = toBase64(`${user.id}:${user.username}:${Date.now()}`);
    return { token, user: { id: user.id, name: user.name, username: user.username, role: user.role } };
  },

  async exportTransactionsCSV(startDate, endDate) {
    const rows = await settingModel.findTransactionsForExport(
      startDate || new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0],
      endDate || new Date().toISOString().split("T")[0],
    );
    if (!rows.length) throw new NotFoundError("Tidak ada data untuk diekspor");
    return toCSV(rows);
  },

  async exportProductsCSV() {
    const rows = await settingModel.findProductsForExport();
    return toCSV(rows);
  },
};

module.exports = { settingService, UnauthorizedError };
