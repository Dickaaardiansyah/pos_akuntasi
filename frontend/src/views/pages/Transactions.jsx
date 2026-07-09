// src/views/pages/Transactions.jsx
import { Eye, X, Printer } from "lucide-react";
import { useTransactionsPresenter } from "../../presenters/useTransactionsPresenter";
import { PageLoader, EmptyState, Pagination, Badge } from "../components/UI";
import { formatRupiah, formatDateTime } from "../../utils/format";

const PAYMENT_LABEL = { cash: "Tunai", debit: "Debit/Kredit", qris: "QRIS", transfer: "Transfer" };

export default function Transactions() {
  const t = useTransactionsPresenter();

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <div className="page-title">Riwayat Transaksi</div>
          <div className="page-subtitle">{t.total} transaksi tercatat</div>
        </div>
      </div>

      <div className="page-body">
        <div className="filter-bar">
          <input type="date" className="form-input" value={t.startDate} onChange={(e) => t.setStartDate(e.target.value)} />
          <input type="date" className="form-input" value={t.endDate} onChange={(e) => t.setEndDate(e.target.value)} />
          <select className="form-select" value={t.paymentMethod} onChange={(e) => t.setPaymentMethod(e.target.value)}>
            <option value="">Semua Metode Bayar</option>
            <option value="cash">Tunai</option>
            <option value="debit">Debit/Kredit</option>
            <option value="qris">QRIS</option>
          </select>
          <button className="btn btn-ghost btn-sm" onClick={t.resetFilters}>Reset</button>
        </div>

        {t.loading ? (
          <PageLoader />
        ) : t.transactions.length === 0 ? (
          <EmptyState icon={Eye} title="Belum ada transaksi" description="Transaksi kasir akan muncul di sini" />
        ) : (
          <>
            <div className="table-container">
              <table>
                <thead>
                  <tr><th>Kode</th><th>Waktu</th><th>Kasir</th><th>Metode</th><th>Total</th><th></th></tr>
                </thead>
                <tbody>
                  {t.transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="font-mono text-xs">{tx.transaction_code}</td>
                      <td className="text-sm">{formatDateTime(tx.created_at)}</td>
                      <td>{tx.cashier_name}</td>
                      <td><Badge variant="blue">{PAYMENT_LABEL[tx.payment_method] || tx.payment_method}</Badge></td>
                      <td className="font-mono font-bold">{formatRupiah(tx.final_amount)}</td>
                      <td>
                        <button className="btn btn-ghost btn-icon btn-sm" onClick={() => t.viewDetail(tx.id)}><Eye size={14} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={t.page} totalPages={t.totalPages} total={t.total} limit={t.limit} onPageChange={t.setPage} />
          </>
        )}
      </div>

      {t.selected && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && t.closeDetail()}>
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">Detail Transaksi</h2>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={t.closeDetail}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div className="statement-row"><span>Kode</span><span className="font-mono">{t.selected.transaction_code}</span></div>
              <div className="statement-row"><span>Waktu</span><span>{formatDateTime(t.selected.created_at)}</span></div>
              <div className="statement-row"><span>Kasir</span><span>{t.selected.cashier_name}</span></div>
              <div className="divider" />
              {t.selected.items?.map((item) => (
                <div key={item.id} className="statement-row">
                  <span>{item.product_name} x{item.quantity}</span>
                  <span className="statement-value">{formatRupiah(item.subtotal)}</span>
                </div>
              ))}
              <div className="divider" />
              <div className="statement-row"><span>Subtotal</span><span className="statement-value">{formatRupiah(t.selected.total_amount)}</span></div>
              <div className="statement-row"><span>Diskon</span><span className="statement-value">-{formatRupiah(t.selected.discount_amount)}</span></div>
              <div className="statement-row statement-row--total"><span>Total</span><span className="statement-value">{formatRupiah(t.selected.final_amount)}</span></div>
              <div className="statement-row"><span>Dibayar</span><span className="statement-value">{formatRupiah(t.selected.payment_amount)}</span></div>
              <div className="statement-row"><span>Kembalian</span><span className="statement-value">{formatRupiah(t.selected.change_amount)}</span></div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={t.closeDetail}>Tutup</button>
              <button className="btn btn-primary" onClick={() => t.printReceipt(t.selected)}>
                <Printer size={14} /> Cetak Struk
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}