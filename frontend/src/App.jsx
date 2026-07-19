// src/App.jsx
import { useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Menu } from "lucide-react";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { PrinterProvider } from "./context/PrinterContext";
import Sidebar from "./views/components/Sidebar";
import Login from "./views/pages/Login";
import Dashboard from "./views/pages/Dashboard";
import Cashier from "./views/pages/Cashier";
import Products from "./views/pages/Products";
import Transactions from "./views/pages/Transactions";
import Reports from "./views/pages/Reports";
import Purchase from "./views/pages/Purchase";
import Settings from "./views/pages/Settings";
import LabaRugi from "./views/pages/LabaRugi";
import StockOpname from "./views/pages/StockOpname";
import StockMutation from "./views/pages/StockMutation";
import CashRegister from "./views/pages/CashRegister";
import Journal from "./views/pages/Journal";
import { PageLoader } from "./views/components/UI";

function PrivateLayout({ children }) {
  const { user, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) return <PageLoader text="Memuat sesi..." />;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="app-layout">
      <Sidebar open={sidebarOpen} onNavigate={() => setSidebarOpen(false)} />

      {/* Backdrop gelap — hanya efektif di mobile karena sidebarOpen cuma bisa
          jadi true lewat tombol hamburger (yang juga cuma tampil di mobile) */}
      {sidebarOpen && (
        <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
      )}

      <main className="main-content">
        <div className="mobile-topbar">
          <button
            className="mobile-menu-btn"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Buka menu"
          >
            <Menu size={20} />
          </button>
          <span className="mobile-topbar__title">
            POS<span>System</span>
          </span>
        </div>
        {children}
      </main>
    </div>
  );
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/dashboard" element={<PrivateLayout><Dashboard /></PrivateLayout>} />
      <Route path="/kasir" element={<PrivateLayout><Cashier /></PrivateLayout>} />
      <Route path="/produk" element={<PrivateLayout><Products /></PrivateLayout>} />
      <Route path="/transaksi" element={<PrivateLayout><Transactions /></PrivateLayout>} />
      <Route path="/laporan" element={<PrivateLayout><Reports /></PrivateLayout>} />
      <Route path="/pembelian" element={<PrivateLayout><Purchase /></PrivateLayout>} />
      <Route path="/stock-opname" element={<PrivateLayout><StockOpname /></PrivateLayout>} />
      <Route path="/mutasi-stok" element={<PrivateLayout><StockMutation /></PrivateLayout>} />
      <Route path="/kas-kecil" element={<PrivateLayout><CashRegister /></PrivateLayout>} />
      <Route path="/jurnal" element={<PrivateLayout><Journal /></PrivateLayout>} />
      <Route path="/laba-rugi" element={<PrivateLayout><LabaRugi /></PrivateLayout>} />
      <Route path="/pengaturan" element={<PrivateLayout><Settings /></PrivateLayout>} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PrinterProvider>
          <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
          <AppRoutes />
        </PrinterProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}