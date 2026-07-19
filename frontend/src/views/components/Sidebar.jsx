// src/views/components/Sidebar.jsx
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard, ShoppingCart, Package, Receipt, FileBarChart2,
  Truck, FileSpreadsheet, Settings as SettingsIcon, Store, LogOut,
  ClipboardCheck, ArrowLeftRight, Wallet, BookOpen,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";

const NAV_SECTIONS = [
  {
    label: "Operasional",
    items: [
      { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
      { to: "/kasir", icon: ShoppingCart, label: "Kasir" },
      { to: "/produk", icon: Package, label: "Produk" },
      { to: "/transaksi", icon: Receipt, label: "Riwayat Transaksi" },
      { to: "/pembelian", icon: Truck, label: "Pembelian Stok" },
      { to: "/stock-opname", icon: ClipboardCheck, label: "Stock Opname" },
      { to: "/mutasi-stok", icon: ArrowLeftRight, label: "Mutasi Stok" },
    ],
  },
  {
    label: "Keuangan",
    items: [
      { to: "/laporan", icon: FileBarChart2, label: "Laporan" },
      { to: "/laba-rugi", icon: FileSpreadsheet, label: "Laba Rugi" },
      { to: "/kas-kecil", icon: Wallet, label: "Kas Kecil" },
      { to: "/jurnal", icon: BookOpen, label: "Jurnal Akuntansi" },
    ],
  },
  {
    label: "Sistem",
    items: [{ to: "/pengaturan", icon: SettingsIcon, label: "Pengaturan" }],
  },
];

export default function Sidebar({ open, onNavigate }) {
  const { user, logout } = useAuth();

  return (
    <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
      <div className="sidebar-logo">
        <div className="logo-icon"><Store size={18} /></div>
        <div>
          <div className="logo-text">Sumber<span>Rahayu</span></div>
          <div className="logo-sub">Toko sembako</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label}>
            <div className="nav-section-label">{section.label}</div>
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
                onClick={onNavigate}
              >
                <item.icon className="nav-icon" size={18} />
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="divider" style={{ margin: "0 12px" }} />
      <div style={{ padding: 12 }}>
        <div className="text-xs text-muted mb-2">Masuk sebagai <b>{user?.name}</b> ({user?.role === "admin" ? "Admin" : "Kasir"})</div>
        <button className="btn btn-ghost btn-sm w-full" onClick={logout}><LogOut size={14} /> Keluar</button>
      </div>
    </aside>
  );
}