// src/views/pages/Dashboard.jsx
import { Link } from "react-router-dom";
import { DollarSign, ShoppingCart, TrendingUp, TrendingDown, Package, AlertTriangle, FileBarChart2 } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useDashboardPresenter } from "../../presenters/useDashboardPresenter";
import { StatCard, PageLoader, SectionHeader } from "../components/UI";
import { formatRupiah } from "../../utils/format";

export default function Dashboard() {
  const { summary, loading, chartData, todayRevenuePct, todayTxPct, incomeStatement, loadingIncome } = useDashboardPresenter();

  if (loading) return <PageLoader text="Memuat dashboard..." />;

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <div className="page-title">Dashboard</div>
          <div className="page-subtitle">Ringkasan performa toko hari ini</div>
        </div>
      </div>

      <div className="page-body">
        <div className="stats-grid">
          <StatCard
            icon={DollarSign} tone="blue" label="Pendapatan Hari Ini"
            value={formatRupiah(summary.today.revenue)}
            change={todayRevenuePct !== null ? `${todayRevenuePct >= 0 ? "+" : ""}${todayRevenuePct}% dari kemarin` : "Belum ada data kemarin"}
            changeTone={todayRevenuePct >= 0 ? "positive" : "negative"}
          />
          <StatCard
            icon={ShoppingCart} tone="green" label="Transaksi Hari Ini"
            value={summary.today.tx_count}
            change={todayTxPct !== null ? `${todayTxPct >= 0 ? "+" : ""}${todayTxPct}% dari kemarin` : "Belum ada data kemarin"}
            changeTone={todayTxPct >= 0 ? "positive" : "negative"}
          />
          <StatCard icon={TrendingUp} tone="purple" label="Pendapatan Bulan Ini" value={formatRupiah(summary.thisMonth.revenue)} />
          <StatCard
            icon={AlertTriangle} tone={summary.lowStockCount > 0 ? "orange" : "green"}
            label="Stok Menipis" value={summary.lowStockCount}
            change={`dari ${summary.totalProducts} total produk`} changeTone="neutral"
          />
        </div>

        <div className="grid-2 mb-4">
          <div className="card chart-card">
            <div className="chart-card__title">Tren Pendapatan 7 Hari Terakhir</div>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent-blue)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--accent-blue)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={11} />
                <YAxis stroke="var(--text-muted)" fontSize={11} tickFormatter={(v) => `${(v / 1000).toFixed(0)}rb`} />
                <Tooltip
                  contentStyle={{ background: "var(--bg-card)", border: "1px solid var(--border-light)", borderRadius: 8, fontSize: 12 }}
                  formatter={(v) => formatRupiah(v)}
                />
                <Area type="monotone" dataKey="revenue" stroke="var(--accent-blue)" fill="url(#revenueGradient)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="card">
            <SectionHeader
              title="Ringkasan Laba Rugi Bulan Ini"
              subtitle="Estimasi berjalan, per hari ini"
              action={<Link to="/laba-rugi" className="btn btn-ghost btn-sm"><FileBarChart2 size={14} /> Detail</Link>}
            />
            {loadingIncome || !incomeStatement ? (
              <div className="text-sm text-muted">Memuat ringkasan laba rugi...</div>
            ) : (
              <>
                <div className="statement-row">
                  <span className="statement-label">Pendapatan Bersih</span>
                  <span className="statement-value">{formatRupiah(incomeStatement.revenue.net_sales)}</span>
                </div>
                <div className="statement-row">
                  <span className="statement-label">Laba Kotor</span>
                  <span className="statement-value">{formatRupiah(incomeStatement.gross_profit)}</span>
                </div>
                <div className="statement-row">
                  <span className="statement-label">Beban Operasional</span>
                  <span className="statement-value">{formatRupiah(incomeStatement.operating_expenses.total)}</span>
                </div>
                <div className={`statement-row statement-row--total ${incomeStatement.net_profit >= 0 ? "statement-row--positive" : "statement-row--negative"}`}>
                  <span className="statement-label">
                    {incomeStatement.net_profit >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                    Laba Bersih
                  </span>
                  <span className="statement-value">{formatRupiah(incomeStatement.net_profit)}</span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="card">
          <div className="chart-card__title">Jumlah Transaksi per Hari</div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={11} />
              <YAxis stroke="var(--text-muted)" fontSize={11} allowDecimals={false} />
              <Tooltip contentStyle={{ background: "var(--bg-card)", border: "1px solid var(--border-light)", borderRadius: 8, fontSize: 12 }} />
              <Area type="monotone" dataKey="tx" stroke="var(--accent-purple)" fill="var(--accent-purple)" fillOpacity={0.15} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card mt-4">
          <div className="flex items-center gap-3">
            <Package size={18} className="text-muted" />
            <div className="text-sm text-muted">
              Total {summary.totalProducts} produk aktif terdaftar di sistem.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
