// src/views/pages/LabaRugi.jsx
// ─────────────────────────────────────────────────────────────────────────────
// VIEW LAYER — Laporan Laba Rugi (Income Statement) & Biaya Operasional.
// Fitur baru pengganti modul AI/Gas/OCR yang telah dicabut dari sistem.
// ─────────────────────────────────────────────────────────────────────────────
import { useState } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { TrendingUp, TrendingDown, Plus, Trash2, Pencil, FileBarChart2 } from "lucide-react";
import { useLabaRugiPresenter, EMPTY_EXPENSE_FORM } from "../../presenters/useLabaRugiPresenter";
import { PageLoader, EmptyState, SectionHeader } from "../components/UI";
import { formatRupiah, formatDate } from "../../utils/format";

export default function LabaRugi() {
  const lr = useLabaRugiPresenter();

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <div className="page-title">Laporan Laba Rugi</div>
          <div className="page-subtitle">Analisis profitabilitas &amp; biaya operasional toko</div>
        </div>
      </div>

      <div className="page-body">
        <div className="filter-bar">
          <input type="date" className="form-input" value={lr.startDate} onChange={(e) => lr.setStartDate(e.target.value)} />
          <span className="text-muted text-sm">s/d</span>
          <input type="date" className="form-input" value={lr.endDate} onChange={(e) => lr.setEndDate(e.target.value)} />
        </div>

        <div className="tab-nav">
          <button className={`tab-btn ${lr.tab === "statement" ? "active" : ""}`} onClick={() => lr.setTab("statement")}>
            <FileBarChart2 size={14} /> Laporan Laba Rugi
          </button>
          <button className={`tab-btn ${lr.tab === "expenses" ? "active" : ""}`} onClick={() => lr.setTab("expenses")}>
            Biaya Operasional
          </button>
        </div>

        {lr.loading ? <PageLoader /> : (
          <>
            {lr.tab === "statement" && <StatementTab lr={lr} />}
            {lr.tab === "expenses" && <ExpensesTab lr={lr} />}
          </>
        )}
      </div>
    </div>
  );
}

function StatementTab({ lr }) {
  const st = lr.statement;
  if (!st) return null;
  const isProfit = st.net_profit >= 0;

  return (
    <div className="grid-2">
      <div className="card">
        <SectionHeader title="Laporan Laba Rugi" subtitle={`${formatDate(st.period.startDate)} – ${formatDate(st.period.endDate)}`} />
        <div className="statement">
          <div className="statement-section-title">Pendapatan</div>
          <div className="statement-row"><span>Penjualan Kotor</span><span className="statement-value">{formatRupiah(st.revenue.gross_sales)}</span></div>
          <div className="statement-row statement-row--indent"><span>Diskon Penjualan</span><span className="statement-value">-{formatRupiah(st.revenue.total_discount)}</span></div>
          <div className="statement-row statement-row--subtotal"><span>Pendapatan Bersih</span><span className="statement-value">{formatRupiah(st.revenue.net_sales)}</span></div>

          <div className="statement-section-title">Harga Pokok Penjualan (HPP)</div>
          <div className="statement-row"><span>HPP ({st.cost_of_goods_sold.units_sold} unit terjual)</span><span className="statement-value">-{formatRupiah(st.cost_of_goods_sold.total_cogs)}</span></div>
          <div className="statement-row statement-row--subtotal"><span>Laba Kotor</span><span className="statement-value">{formatRupiah(st.gross_profit)}</span></div>

          <div className="statement-section-title">Beban Operasional</div>
          {st.operating_expenses.by_category.length === 0 ? (
            <div className="statement-row statement-row--indent"><span>Tidak ada catatan biaya</span><span className="statement-value">Rp 0</span></div>
          ) : st.operating_expenses.by_category.map((e) => (
            <div key={e.category} className="statement-row statement-row--indent"><span>{e.category}</span><span className="statement-value">-{formatRupiah(e.total)}</span></div>
          ))}
          <div className="statement-row statement-row--subtotal"><span>Laba Operasional</span><span className="statement-value">{formatRupiah(st.operating_profit)}</span></div>

          {st.tax.enabled && (
            <>
              <div className="statement-section-title">Pajak</div>
              <div className="statement-row"><span>Pajak Penghasilan ({st.tax.rate_percent}%)</span><span className="statement-value">-{formatRupiah(st.tax.amount)}</span></div>
            </>
          )}

          <div className={`statement-row statement-row--total ${isProfit ? "statement-row--positive" : "statement-row--negative"}`}>
            <span className="statement-label">{isProfit ? <TrendingUp size={16} /> : <TrendingDown size={16} />} Laba Bersih</span>
            <span className="statement-value">{formatRupiah(st.net_profit)}</span>
          </div>
        </div>
      </div>

      <div className="flex-col gap-4">
        <div className="card">
          <SectionHeader title="Rasio & Analisis Keuangan" subtitle="Perhitungan akuntansi lanjutan" />
          <div className="ratio-grid">
            <RatioCard label="Margin Laba Kotor" value={`${st.ratios.gross_profit_margin_percent}%`} />
            <RatioCard label="Margin Laba Operasional" value={`${st.ratios.operating_profit_margin_percent}%`} />
            <RatioCard label="Margin Laba Bersih" value={`${st.ratios.net_profit_margin_percent}%`} />
            <RatioCard label="Rasio HPP" value={`${st.ratios.cogs_ratio_percent}%`} />
            <RatioCard label="Rasio Beban Operasional" value={`${st.ratios.operating_expense_ratio_percent}%`} />
            <RatioCard
              label="Perputaran Persediaan"
              value={st.inventory.inventory_turnover_ratio !== null ? `${st.inventory.inventory_turnover_ratio}x` : "-"}
            />
          </div>
        </div>

        <div className="card">
          <SectionHeader title="Nilai Persediaan & Titik Impas" />
          <div className="statement-row"><span>Nilai Persediaan (harga modal)</span><span className="statement-value">{formatRupiah(st.inventory.ending_inventory_at_cost)}</span></div>
          <div className="statement-row"><span>Nilai Persediaan (harga jual)</span><span className="statement-value">{formatRupiah(st.inventory.ending_inventory_at_retail)}</span></div>
          <div className="statement-row"><span>Total Unit di Gudang</span><span className="statement-value">{st.inventory.total_units_in_stock}</span></div>
          <div className="divider" />
          <div className="statement-row"><span>Rasio Margin Kontribusi</span><span className="statement-value">{st.break_even_analysis.contribution_margin_ratio_percent}%</span></div>
          <div className="statement-row statement-row--subtotal">
            <span>Estimasi Titik Impas (Break-Even)</span>
            <span className="statement-value">
              {st.break_even_analysis.estimated_break_even_revenue !== null ? formatRupiah(st.break_even_analysis.estimated_break_even_revenue) : "Tidak dapat dihitung"}
            </span>
          </div>
          <div className="text-xs text-muted mt-2">
            Estimasi pendapatan yang dibutuhkan agar laba operasional = 0, dengan asumsi seluruh beban operasional bersifat tetap pada periode berjalan.
          </div>
        </div>

        {lr.trendChartData.length > 0 && (
          <div className="card chart-card">
            <div className="chart-card__title">Tren Laba Kotor 12 Bulan Terakhir</div>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={lr.trendChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" stroke="var(--text-muted)" fontSize={11} />
                <YAxis stroke="var(--text-muted)" fontSize={11} tickFormatter={(v) => `${(v / 1000).toFixed(0)}rb`} />
                <Tooltip contentStyle={{ background: "var(--bg-card)", border: "1px solid var(--border-light)", borderRadius: 8, fontSize: 12 }} formatter={(v) => formatRupiah(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="Pendapatan" stroke="var(--accent-blue)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="HPP" stroke="var(--accent-orange)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Laba Kotor" stroke="var(--accent-green)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

function RatioCard({ label, value }) {
  return (
    <div className="ratio-card">
      <div className="ratio-label">{label}</div>
      <div className="ratio-value">{value}</div>
    </div>
  );
}

function ExpensesTab({ lr }) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);

  function openCreate() { setEditing(null); setShowForm(true); }
  function openEdit(expense) { setEditing(expense); setShowForm(true); }

  const totalExpense = lr.expenses.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <div>
      <SectionHeader
        title={`Biaya Operasional (Total: ${formatRupiah(totalExpense)})`}
        subtitle="Sewa, gaji, listrik, dan biaya lain di luar HPP"
        action={<button className="btn btn-primary btn-sm" onClick={openCreate}><Plus size={14} /> Catat Biaya</button>}
      />

      {lr.expenses.length === 0 ? (
        <EmptyState title="Belum ada catatan biaya" description="Tambahkan biaya operasional untuk periode ini" />
      ) : (
        <div className="table-container">
          <table>
            <thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th>Jumlah</th><th></th></tr></thead>
            <tbody>
              {lr.expenses.map((e) => (
                <tr key={e.id}>
                  <td className="text-sm">{formatDate(e.expense_date)}</td>
                  <td>{lr.categories.find((c) => c.id === e.category)?.label || e.category}</td>
                  <td className="text-sm">{e.description || "-"}</td>
                  <td className="font-mono font-bold">{formatRupiah(e.amount)}</td>
                  <td>
                    <div className="flex gap-2">
                      <button className="btn btn-ghost btn-icon btn-sm" onClick={() => openEdit(e)}><Pencil size={14} /></button>
                      <button className="btn btn-ghost btn-icon btn-sm" onClick={() => lr.removeExpense(e)}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <ExpenseFormModal
          categories={lr.categories}
          editExpense={editing}
          onSubmit={editing ? (payload) => lr.updateExpense(editing.id, payload) : lr.createExpense}
          onClose={() => setShowForm(false)}
        />
      )}
    </div>
  );
}

function ExpenseFormModal({ categories, editExpense, onSubmit, onClose }) {
  const [form, setForm] = useState(editExpense ? { ...editExpense } : EMPTY_EXPENSE_FORM);
  const [submitting, setSubmitting] = useState(false);

  function setField(name, value) { setForm((f) => ({ ...f, [name]: value })); }

  async function submit() {
    setSubmitting(true);
    const ok = await onSubmit(form);
    setSubmitting(false);
    if (ok) onClose();
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal--small">
        <div className="modal-header"><h2 className="modal-title">{editExpense ? "Edit Biaya" : "Catat Biaya Operasional"}</h2></div>
        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Tanggal</label>
            <input type="date" className="form-input" value={form.expense_date} onChange={(e) => setField("expense_date", e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Kategori</label>
            <select className="form-select" value={form.category} onChange={(e) => setField("category", e.target.value)}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Keterangan</label>
            <input className="form-input" value={form.description || ""} onChange={(e) => setField("description", e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Jumlah (Rp)</label>
            <input type="number" className="form-input" value={form.amount} onChange={(e) => setField("amount", e.target.value)} />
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
