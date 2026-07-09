// src/views/pages/Reports.jsx
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useReportsPresenter } from "../../presenters/useReportsPresenter";
import { PageLoader, StatCard } from "../components/UI";
import { DollarSign, ShoppingCart, TrendingUp, Percent } from "lucide-react";
import { formatRupiah } from "../../utils/format";

export default function Reports() {
  const r = useReportsPresenter();

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <div className="page-title">Laporan Penjualan</div>
          <div className="page-subtitle">Analisis performa penjualan produk</div>
        </div>
      </div>

      <div className="page-body">
        <div className="filter-bar">
          <select className="form-select" value={r.period} onChange={(e) => r.setPeriod(e.target.value)}>
            <option value="daily">Harian</option>
            <option value="weekly">Mingguan</option>
            <option value="monthly">Bulanan</option>
          </select>
          <input type="date" className="form-input" value={r.startDate} onChange={(e) => r.setStartDate(e.target.value)} />
          <input type="date" className="form-input" value={r.endDate} onChange={(e) => r.setEndDate(e.target.value)} />
        </div>

        {r.loading ? <PageLoader /> : (
          <>
            <div className="stats-grid">
              <StatCard icon={DollarSign} tone="blue" label="Total Pendapatan" value={formatRupiah(r.report.summary.total_revenue || 0)} />
              <StatCard icon={ShoppingCart} tone="green" label="Total Transaksi" value={r.report.summary.total_transactions || 0} />
              <StatCard icon={TrendingUp} tone="purple" label="Rata-rata / Transaksi" value={formatRupiah(r.report.summary.avg_transaction || 0)} />
              <StatCard icon={Percent} tone="orange" label="Total Diskon" value={formatRupiah(r.report.summary.total_discount || 0)} />
            </div>

            <div className="card chart-card mb-4">
              <div className="chart-card__title">Pendapatan per Periode</div>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={r.chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="period" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} tickFormatter={(v) => `${(v / 1000).toFixed(0)}rb`} />
                  <Tooltip contentStyle={{ background: "var(--bg-card)", border: "1px solid var(--border-light)", borderRadius: 8, fontSize: 12 }} formatter={(v) => formatRupiah(v)} />
                  <Bar dataKey="revenue" fill="var(--accent-blue)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid-2">
              <div className="card">
                <div className="chart-card__title">Produk Terlaris</div>
                <div className="table-container">
                  <table>
                    <thead><tr><th>Produk</th><th>Qty</th><th>Pendapatan</th></tr></thead>
                    <tbody>
                      {r.report.topProducts.map((p, i) => (
                        <tr key={i}>
                          <td>{p.name}</td>
                          <td>{p.total_qty}</td>
                          <td className="font-mono">{formatRupiah(p.total_revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <div className="chart-card__title">Pendapatan per Kategori</div>
                <div className="table-container">
                  <table>
                    <thead><tr><th>Kategori</th><th>Qty</th><th>Pendapatan</th></tr></thead>
                    <tbody>
                      {r.report.categoryRevenue.map((c, i) => (
                        <tr key={i}>
                          <td>{c.category}</td>
                          <td>{c.qty}</td>
                          <td className="font-mono">{formatRupiah(c.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
