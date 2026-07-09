// src/views/components/UI.jsx
// ─────────────────────────────────────────────────────────────────────────────
// VIEW LAYER — komponen UI generik yang dipakai berbagai halaman. Murni
// presentasional: tidak ada pemanggilan model/API di sini. Semua gaya visual
// diambil dari class CSS semantik (lihat src/styles/components.css),
// bukan dari inline style seperti pada versi sebelumnya.
// ─────────────────────────────────────────────────────────────────────────────
import { X, AlertTriangle, CheckCircle, Info } from "lucide-react";

export function Spinner({ size = 20, tone = "accent" }) {
  return <div className={`ui-spinner ui-spinner--${tone}`} style={{ width: size, height: size }} />;
}

export function PageLoader({ text = "Memuat..." }) {
  return (
    <div className="ui-page-loader">
      <Spinner size={32} />
      <div className="ui-page-loader__text">{text}</div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="ui-empty-state">
      {Icon && <Icon size={48} className="ui-empty-state__icon" />}
      <div className="ui-empty-state__title">{title}</div>
      {description && <div className="ui-empty-state__description">{description}</div>}
      {action}
    </div>
  );
}

export function ConfirmDialog({ title, message, onConfirm, onCancel, danger = false, loading = false }) {
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="modal modal--small">
        <div className="modal-header">
          <div className="ui-confirm-dialog__heading">
            <AlertTriangle size={18} className={danger ? "ui-icon-danger" : "ui-icon-warning"} />
            <h2 className="modal-title">{title}</h2>
          </div>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onCancel}><X size={16} /></button>
        </div>
        <div className="modal-body">
          <p className="ui-confirm-dialog__message">{message}</p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onCancel} disabled={loading}>Batal</button>
          <button className={`btn ${danger ? "btn-danger" : "btn-primary"}`} onClick={onConfirm} disabled={loading}>
            {loading ? <Spinner size={16} tone="white" /> : null}
            {loading ? "Memproses..." : "Konfirmasi"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function StatCard({ icon: Icon, tone = "blue", label, value, change, changeTone = "neutral" }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon stat-icon--${tone}`}>
        <Icon size={20} />
      </div>
      <div className="stat-info">
        <div className="label">{label}</div>
        <div className="value">{value}</div>
        {change && <div className={`change change--${changeTone}`}>{change}</div>}
      </div>
    </div>
  );
}

export function Badge({ children, variant = "blue" }) {
  return <span className={`badge badge-${variant}`}>{children}</span>;
}

export function SectionHeader({ title, subtitle, action }) {
  return (
    <div className="ui-section-header">
      <div>
        <div className="ui-section-header__title">{title}</div>
        {subtitle && <div className="ui-section-header__subtitle">{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}

const ALERT_CONFIG = {
  info: { tone: "info", Icon: Info },
  success: { tone: "success", Icon: CheckCircle },
  warning: { tone: "warning", Icon: AlertTriangle },
  danger: { tone: "danger", Icon: AlertTriangle },
};

export function AlertBanner({ type = "info", title, message, onClose }) {
  const { tone, Icon } = ALERT_CONFIG[type];
  return (
    <div className={`ui-alert-banner ui-alert-banner--${tone}`}>
      <Icon size={16} className="ui-alert-banner__icon" />
      <div className="ui-alert-banner__body">
        {title && <div className="ui-alert-banner__title">{title}</div>}
        <div className="ui-alert-banner__message">{message}</div>
      </div>
      {onClose && (
        <button onClick={onClose} className="ui-alert-banner__close"><X size={14} /></button>
      )}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = "Cari...", className = "" }) {
  return (
    <div className={`ui-search-input ${className}`}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="ui-search-input__icon">
        <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
      </svg>
      <input
        className="form-input ui-search-input__field"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

export function Pagination({ page, totalPages, total, limit, onPageChange }) {
  if (totalPages <= 1) return null;
  return (
    <div className="ui-pagination">
      <span className="ui-pagination__summary">
        Menampilkan {(page - 1) * limit + 1}–{Math.min(page * limit, total)} dari {total} data
      </span>
      <div className="ui-pagination__controls">
        <button className="btn btn-ghost btn-sm" onClick={() => onPageChange(1)} disabled={page === 1}>«</button>
        <button className="btn btn-ghost btn-sm" onClick={() => onPageChange(page - 1)} disabled={page === 1}>‹</button>
        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
          let p;
          if (totalPages <= 5) p = i + 1;
          else if (page <= 3) p = i + 1;
          else if (page >= totalPages - 2) p = totalPages - 4 + i;
          else p = page - 2 + i;
          return (
            <button key={p} className={`btn btn-sm ${p === page ? "btn-primary" : "btn-ghost"}`} onClick={() => onPageChange(p)}>{p}</button>
          );
        })}
        <button className="btn btn-ghost btn-sm" onClick={() => onPageChange(page + 1)} disabled={page === totalPages}>›</button>
        <button className="btn btn-ghost btn-sm" onClick={() => onPageChange(totalPages)} disabled={page === totalPages}>»</button>
      </div>
    </div>
  );
}
