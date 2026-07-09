// src/models/purchaseModel.js — MODEL layer: pembelian stok & supplier
import { httpClient } from "./httpClient";

export const purchaseModel = {
  listSuppliers: () => httpClient.get("/suppliers"),
  createSupplier: (payload) => httpClient.post("/suppliers", payload),
  updateSupplier: (id, payload) => httpClient.put(`/suppliers/${id}`, payload),
  removeSupplier: (id) => httpClient.delete(`/suppliers/${id}`),

  create: (payload) => httpClient.post("/purchases", payload),
  list: (params) => httpClient.get("/purchases", params),
  getById: (id) => httpClient.get(`/purchases/${id}`),
  getReport: (params) => httpClient.get("/purchases/report", params),
  getDashboard: () => httpClient.get("/purchases/dashboard"),
};
