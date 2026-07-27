// src/views/pages/Dashboard.jsx
import { Link } from "react-router-dom";
import { DollarSign, ShoppingCart, TrendingUp, TrendingDown, Package, AlertTriangle, FileBarChart2, CalendarRange, Wallet, Boxes, Receipt, MinusCircle, Award, CalendarDays, CircleDot } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useDashboardPresenter } from "../../presenters/useDashboardPresenter";
import { StatCard, PageLoader, SectionHeader } from "../components/UI";
import { formatRupiah } from "../../utils/format";
import { useAuth } from "../../context/AuthContext";
import { useShift } from "../../context/ShiftContext";

const CHART_RANGE_OPTIONS = [
  { label: "7 Hari", days: 7 },
  { label: "14 Hari", days: 14 },
  { label: "30 Hari", days: 30 },
];

function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function DashboardHeader() {
  const { user } = useAuth();
  const { shift } = useShift();
  const today = new Date().toLocaleDateString("id-ID", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  return (
    <div className="dashboard-header-right">
      <div className="dashboard-header-date">
        <CalendarDays size={14} />
        {today}
      </div>
      <div className={`dashboard-shift-badge ${shift ? "dashboard-shift-badge--open" : "dashboard-shift-badge--closed"}`}>
        <CircleDot size={10} />
        {shift ? "Shift Aktif" : "Belum Ada Shift"}
      </div>
      <div className="dashboard-avatar" title={user?.name || "Pengguna"}>
        {getInitials(user?.name)}
      </div>
    </div>
  );
}

function RankBar({ value, max, variant }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="dashboard-rank-item__bar-track">
      <div
        className={`dashboard-rank-item__bar-fill${variant === "expense" ? " dashboard-rank-item__bar-fill--expense" : ""}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function formatChangeText(pct) {
  if (pct === null) return "Belum ada data kemarin";
  const arrow = pct >= 0 ? "↑" : "↓";
  return `${arrow} ${Math.abs(pct)}% dari kemarin`;
}

export default function Dashboard() {
  const {
    summary, loading, chartData, todayRevenuePct, todayTxPct, incomeStatement, loadingIncome,
    chartRangeDays, setChartRangeDays, loadingChart,
  } = useDashboardPresenter();

  if (loading) return <PageLoader text="Memuat dashboard..." />;

  return (
    <div className="fade-in dashboard-page">
      <div className="page-header">
        <div>
          <div className="page-title">Dashboard</div>
          <div className="page-subtitle">Ringkasan performa toko hari ini</div>
        </div>
        <DashboardHeader />
      </div>

      <div className="page-body">
        <div className="stats-grid">
          <StatCard
            icon={DollarSign} tone="blue" label="Pendapatan Hari Ini"
            value={formatRupiah(summary.today.revenue)}
            change={formatChangeText(todayRevenuePct !== null ? Number(todayRevenuePct) : null)}
            changeTone={todayRevenuePct >= 0 ? "positive" : "negative"}
          />
          <StatCard
            icon={ShoppingCart} tone="green" label="Transaksi Hari Ini"
            value={summary.today.tx_count}
            change={formatChangeText(todayTxPct !== null ? Number(todayTxPct) : null)}
            changeTone={todayTxPct >= 0 ? "positive" : "negative"}
          />
          <StatCard
            icon={CalendarRange} tone="cyan" label="Pendapatan Minggu Ini"
            value={formatRupiah(summary.thisWeek.revenue)}
            change={`${summary.thisWeek.tx_count} transaksi`} changeTone="neutral"
          />
          <StatCard icon={TrendingUp} tone="purple" label="Pendapatan Bulan Ini" value={formatRupiah(summary.thisMonth.revenue)} />
          <StatCard
            icon={TrendingUp} tone="green" label="Laba Kotor Bulan Ini"
            value={loadingIncome || !incomeStatement ? "..." : formatRupiah(incomeStatement.gross_profit)}
          />
          <StatCard
            icon={MinusCircle} tone="red" label="Total Pengeluaran Bulan Ini"
            value={formatRupiah(summary.expensesThisMonth)}
          />
          <StatCard
            icon={Wallet} tone={summary.cashShiftOpen ? "blue" : "orange"} label="Saldo Kas"
            value={formatRupiah(summary.cashBalance)}
            change={summary.cashShiftOpen ? "Sesi kas sedang terbuka" : "Belum ada sesi kas terbuka"}
            changeTone="neutral"
          />
          <StatCard
            icon={Boxes} tone="purple" label="Nilai Persediaan"
            value={formatRupiah(summary.inventoryValueAtCost)}
            change="Dihitung dari stok x harga modal" changeTone="neutral"
          />
          <StatCard
            icon={Receipt} tone={summary.receivablesOverdue > 0 ? "red" : "cyan"} label="Piutang Belum Tertagih"
            value={formatRupiah(summary.receivablesOutstanding)}
            change={summary.receivablesOverdue > 0 ? `${formatRupiah(summary.receivablesOverdue)} jatuh tempo` : "Tidak ada yang jatuh tempo"}
            changeTone={summary.receivablesOverdue > 0 ? "negative" : "positive"}
          />
          <StatCard
            icon={AlertTriangle} tone={summary.lowStockCount > 0 ? "orange" : "green"}
            label="Stok Menipis" value={summary.lowStockCount}
            change={`dari ${summary.totalProducts} total produk`} changeTone="neutral"
          />
        </div>

        <div className="grid-2 mb-4">
          <div className="card chart-card">
            <div className="dashboard-chart-header">
              <div className="chart-card__title">Tren Pendapatan {chartRangeDays} Hari Terakhir</div>
              <div className="dashboard-range-group">
                {CHART_RANGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.days}
                    type="button"
                    className={`dashboard-range-btn ${chartRangeDays === opt.days ? "dashboard-range-btn--active" : ""}`}
                    onClick={() => setChartRangeDays(opt.days)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent-blue)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--accent-blue)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}rb`} />
                <Tooltip
                  contentStyle={{ background: "var(--bg-card)", border: "1px solid var(--border-light)", borderRadius: 10, fontSize: 12, boxShadow: "var(--shadow)" }}
                  labelStyle={{ fontWeight: 700, marginBottom: 4, color: "var(--text-primary)" }}
                  formatter={(v) => [formatRupiah(v), "Pendapatan"]}
                  cursor={{ stroke: "var(--accent-blue)", strokeWidth: 1, strokeDasharray: "4 4" }}
                />
                <Area
                  type="monotone" dataKey="revenue" stroke="var(--accent-blue)" fill="url(#revenueGradient)" strokeWidth={2}
                  dot={{ r: 3, stroke: "var(--accent-blue)", strokeWidth: 2, fill: "var(--bg-card)" }}
                  activeDot={{ r: 5, stroke: "var(--accent-blue)", strokeWidth: 2, fill: "var(--accent-blue)" }}
                  isAnimationActive={!loadingChart}
                />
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

        <div className="grid-2 mb-4">
          <div className="card">
            <div className="flex items-center gap-3 mb-3">
              <div className="dashboard-section-icon dashboard-section-icon--blue"><Award size={16} /></div>
              <div>
                <div className="ui-section-header__title">Penjualan Terlaris</div>
                <div className="ui-section-header__subtitle">5 produk dengan omzet tertinggi bulan ini</div>
              </div>
            </div>
            {summary.topProducts.length === 0 ? (
              <div className="text-sm text-muted">Belum ada penjualan tercatat bulan ini.</div>
            ) : (
              <div className="dashboard-rank-list">
                {(() => {
                  const maxRevenue = Math.max(...summary.topProducts.map((p) => p.revenue), 1);
                  return summary.topProducts.map((p, idx) => (
                    <div className="dashboard-rank-item" key={`${p.name}-${idx}`}>
                      <div className={`dashboard-rank-item__badge dashboard-rank-item__badge--${idx + 1}`}>{idx + 1}</div>
                      <div className="dashboard-rank-item__body">
                        <div className="dashboard-rank-item__row">
                          <div className="dashboard-rank-item__title">{p.name}</div>
                          <div className="dashboard-rank-item__value">{formatRupiah(p.revenue)}</div>
                        </div>
                        <div className="dashboard-rank-item__subtitle">{p.category} · {p.qty} unit terjual</div>
                        <RankBar value={p.revenue} max={maxRevenue} />
                      </div>
                    </div>
                  ));
                })()}
              </div>
            )}
          </div>

          <div className="card">
            <div className="flex items-center gap-3 mb-3">
              <div className="dashboard-section-icon dashboard-section-icon--red"><Receipt size={16} /></div>
              <div>
                <div className="ui-section-header__title">Beban Perusahaan</div>
                <div className="ui-section-header__subtitle">Pengeluaran bulan ini per kategori</div>
              </div>
            </div>
            {summary.expensesByCategory.length === 0 ? (
              <div className="text-sm text-muted">Belum ada beban tercatat bulan ini.</div>
            ) : (
              <div className="dashboard-rank-list">
                {(() => {
                  const maxExpense = Math.max(...summary.expensesByCategory.map((e) => e.total), 1);
                  return summary.expensesByCategory.map((e, idx) => (
                    <div className="dashboard-rank-item" key={`${e.category}-${idx}`}>
                      <div className="dashboard-rank-item__badge">{idx + 1}</div>
                      <div className="dashboard-rank-item__body">
                        <div className="dashboard-rank-item__row">
                          <div className="dashboard-rank-item__title">{e.category}</div>
                          <div className="dashboard-rank-item__value">{formatRupiah(e.total)}</div>
                        </div>
                        <div className="dashboard-rank-item__subtitle">{e.entry_count} entri pengeluaran</div>
                        <RankBar value={e.total} max={maxExpense} variant="expense" />
                      </div>
                    </div>
                  ));
                })()}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="chart-card__title">Jumlah Transaksi per Hari</div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="var(--text-muted)" fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{ background: "var(--bg-card)", border: "1px solid var(--border-light)", borderRadius: 10, fontSize: 12, boxShadow: "var(--shadow)" }}
                labelStyle={{ fontWeight: 700, marginBottom: 4, color: "var(--text-primary)" }}
                formatter={(v) => [v, "Transaksi"]}
                cursor={{ stroke: "var(--accent-purple)", strokeWidth: 1, strokeDasharray: "4 4" }}
              />
              <Area
                type="monotone" dataKey="tx" stroke="var(--accent-purple)" fill="var(--accent-purple)" fillOpacity={0.15} strokeWidth={2}
                dot={{ r: 3, stroke: "var(--accent-purple)", strokeWidth: 2, fill: "var(--bg-card)" }}
                activeDot={{ r: 5, stroke: "var(--accent-purple)", strokeWidth: 2, fill: "var(--accent-purple)" }}
              />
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