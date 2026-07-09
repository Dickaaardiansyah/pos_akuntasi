// src/views/pages/Products.jsx
import { useState } from "react";
import { Plus, Pencil, Trash2, PackagePlus, Barcode as BarcodeIcon, Sparkles, Tags } from "lucide-react";
import { useProductsPresenter, useProductFormPresenter } from "../../presenters/useProductsPresenter";
import { PageLoader, EmptyState, SearchInput, Badge, SectionHeader } from "../components/UI";
import BarcodeModal from "../components/BarcodeModal";
import { formatRupiah } from "../../utils/format";

export default function Products() {
  const pr = useProductsPresenter();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [stockTarget, setStockTarget] = useState(null);
  const [labelProduct, setLabelProduct] = useState(null);
  const [showLabelAll, setShowLabelAll] = useState(false);

  function openCreate() { setEditing(null); setShowForm(true); }
  function openEdit(product) { setEditing(product); setShowForm(true); }

  if (pr.loading) return <PageLoader text="Memuat produk..." />;

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <div className="page-title">Produk</div>
          <div className="page-subtitle">{pr.products.length} produk terdaftar</div>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-ghost" onClick={() => setShowLabelAll(true)}><Tags size={16} /> Cetak Label</button>
          <button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Tambah Produk</button>
        </div>
      </div>

      <div className="page-body">
        <div className="filter-bar">
          <SearchInput value={pr.search} onChange={pr.setSearch} placeholder="Cari nama/barcode..." className="w-full" />
          <select className="form-select" value={pr.filterCategory} onChange={(e) => pr.setFilterCategory(e.target.value)}>
            <option value="">Semua Kategori</option>
            {pr.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={pr.filterLowStock} onChange={(e) => pr.setFilterLowStock(e.target.checked)} />
            Stok menipis saja
          </label>
        </div>

        {pr.filtered.length === 0 ? (
          <EmptyState icon={PackagePlus} title="Belum ada produk" description="Tambahkan produk pertama Anda" action={<button className="btn btn-primary" onClick={openCreate}>Tambah Produk</button>} />
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Barcode</th><th>Nama</th><th>Kategori</th><th>Harga Jual</th><th>Harga Modal</th><th>Stok</th><th></th>
                </tr>
              </thead>
              <tbody>
                {pr.filtered.map((product) => (
                  <tr key={product.id} className={product.stock <= product.min_stock ? "low-stock-row" : ""}>
                    <td className="font-mono text-xs">{product.barcode}</td>
                    <td className="font-bold">{product.name}</td>
                    <td>{product.category_name || "-"}</td>
                    <td className="font-mono">{formatRupiah(product.price)}</td>
                    <td className="font-mono text-muted">{formatRupiah(product.cost_price)}</td>
                    <td>
                      {product.stock} {product.unit}
                      {product.stock <= product.min_stock && <Badge variant="orange">Menipis</Badge>}
                    </td>
                    <td>
                      <div className="flex gap-2">
                        <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setLabelProduct(product)} title="Cetak label"><Tags size={14} /></button>
                        <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setStockTarget(product)} title="Sesuaikan stok"><BarcodeIcon size={14} /></button>
                        <button className="btn btn-ghost btn-icon btn-sm" onClick={() => openEdit(product)}><Pencil size={14} /></button>
                        <button className="btn btn-ghost btn-icon btn-sm" onClick={() => pr.deleteProduct(product)}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <ProductFormModal
          editProduct={editing}
          categories={pr.categories}
          onSuccess={pr.reload}
          onClose={() => setShowForm(false)}
        />
      )}

      {stockTarget && (
        <StockAdjustModal product={stockTarget} onUpdate={pr.updateStock} onClose={() => setStockTarget(null)} />
      )}

      {labelProduct && (
        <BarcodeModal products={pr.products} initialProduct={labelProduct} onClose={() => setLabelProduct(null)} />
      )}
      {showLabelAll && (
        <BarcodeModal products={pr.products} onClose={() => setShowLabelAll(false)} />
      )}
    </div>
  );
}

function ProductFormModal({ editProduct, categories, onSuccess, onClose }) {
  const f = useProductFormPresenter(editProduct, onSuccess, onClose);

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal--large">
        <div className="modal-header">
          <h2 className="modal-title">{editProduct ? "Edit Produk" : "Tambah Produk"}</h2>
        </div>
        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Barcode</label>
            <div className="flex gap-2">
              <input className="form-input" value={f.form.barcode} onChange={(e) => f.setField("barcode", e.target.value)} placeholder="Scan atau ketik manual" />
              <button type="button" className="btn btn-ghost btn-sm" onClick={f.generateBarcode}><Sparkles size={14} /> Generate</button>
            </div>
            {f.barcodeStatus === "checking" && <div className="form-hint">Memeriksa ketersediaan barcode...</div>}
            {f.barcodeStatus === "duplicate" && <div className="form-hint form-hint--error">Barcode sudah digunakan produk lain</div>}
            {f.barcodeStatus === "ok" && f.form.barcode && <div className="form-hint form-hint--success">Barcode tersedia</div>}
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Nama Produk</label>
              <input className="form-input" value={f.form.name} onChange={(e) => f.setField("name", e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Kategori</label>
              <select className="form-select" value={f.form.category_id || ""} onChange={(e) => f.setField("category_id", e.target.value)}>
                <option value="">Pilih kategori</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Harga Jual</label>
              <input type="number" className="form-input" value={f.form.price} onChange={(e) => f.setField("price", e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Harga Modal</label>
              <input type="number" className="form-input" value={f.form.cost_price} onChange={(e) => f.setField("cost_price", e.target.value)} />
            </div>
          </div>

          <div className="grid-2">
            {!editProduct && (
              <div className="form-group">
                <label className="form-label">Stok Awal</label>
                <input type="number" className="form-input" value={f.form.stock} onChange={(e) => f.setField("stock", e.target.value)} />
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Stok Minimum</label>
              <input type="number" className="form-input" value={f.form.min_stock} onChange={(e) => f.setField("min_stock", e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Satuan</label>
              <input className="form-input" value={f.form.unit} onChange={(e) => f.setField("unit", e.target.value)} placeholder="pcs, botol, kg, dll" />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Deskripsi (opsional)</label>
            <textarea className="form-textarea" value={f.form.description || ""} onChange={(e) => f.setField("description", e.target.value)} />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Batal</button>
          <button className="btn btn-primary" onClick={f.submit} disabled={f.submitting}>
            {f.submitting ? "Menyimpan..." : "Simpan Produk"}
          </button>
        </div>
      </div>
    </div>
  );
}

function StockAdjustModal({ product, onUpdate, onClose }) {
  const [type, setType] = useState("in");
  const [quantity, setQuantity] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setSubmitting(true);
    const ok = await onUpdate(product, { quantity: parseInt(quantity), type, notes });
    setSubmitting(false);
    if (ok) onClose();
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal--small">
        <div className="modal-header"><h2 className="modal-title">Sesuaikan Stok — {product.name}</h2></div>
        <div className="modal-body">
          <div className="text-sm text-muted mb-3">Stok saat ini: <b>{product.stock} {product.unit}</b></div>
          <div className="form-group">
            <label className="form-label">Jenis Perubahan</label>
            <select className="form-select" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="in">Tambah Stok (masuk)</option>
              <option value="out">Kurangi Stok (keluar/rusak)</option>
              <option value="adjustment">Set Ulang ke Jumlah Tertentu</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">{type === "adjustment" ? "Jumlah Baru" : "Jumlah"}</label>
            <input type="number" className="form-input" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Catatan (opsional)</label>
            <input className="form-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Batal</button>
          <button className="btn btn-primary" onClick={submit} disabled={submitting}>{submitting ? "Menyimpan..." : "Simpan"}</button>
        </div>
      </div>
    </div>
  );
}
