// models/transactionModel.js
// ─────────────────────────────────────────────────────────────────────────────
// MODEL LAYER — akses data untuk transaksi penjualan & itemnya.
// Menyimpan snapshot cost_price di setiap item agar laporan Laba Rugi (HPP)
// tetap akurat walau harga modal produk berubah di kemudian hari.
// ─────────────────────────────────────────────────────────────────────────────
const { query, queryOne, transaction } = require("../config/database");

const transactionModel = {
  /**
   * Menjalankan seluruh proses checkout dalam satu transaksi DB:
   * validasi stok, kunci baris produk, insert header + item, update stok,
   * catat riwayat stok. `items` = [{ product_id, quantity }]
   */
  async createSale({
    items,
    paymentMethod,
    paymentAmount,
    customerName,
    cashierName,
    discountAmount,
    notes,
    transactionCode,
    occurredAt,
  }) {
    return transaction(async (conn) => {
      const productCache = {};
      for (const item of items) {
        const [rows] = await conn.execute(
          "SELECT * FROM products WHERE id = ? AND is_active = 1 FOR UPDATE",
          [item.product_id],
        );
        const product = rows[0];
        if (!product)
          throw new Error(`Produk ID ${item.product_id} tidak ditemukan`);
        if (product.stock < item.quantity) {
          throw new Error(
            `Stok ${product.name} tidak mencukupi. Tersedia: ${product.stock}`,
          );
        }
        productCache[item.product_id] = product;
      }

      let totalAmount = 0;
      for (const item of items)
        totalAmount +=
          parseFloat(productCache[item.product_id].price) * item.quantity;

      const discount = parseFloat(discountAmount) || 0;
      const finalAmount = totalAmount - discount;
      const paid = parseFloat(paymentAmount) || finalAmount;
      const change = paid - finalAmount;
      if (paid < finalAmount)
        throw new Error("Jumlah pembayaran kurang dari total");

      const [txResult] = await conn.execute(
        `INSERT INTO transactions
           (transaction_code, total_amount, discount_amount, tax_amount, final_amount,
            payment_method, payment_amount, change_amount, customer_name, cashier_name, notes, status, created_at)
         VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, 'completed', ?)`,
        [
          transactionCode,
          totalAmount,
          discount,
          finalAmount,
          paymentMethod || "cash",
          paid,
          change,
          customerName || "",
          cashierName || "Kasir",
          notes || "",
          occurredAt,
        ],
      );

      const transactionId = txResult.insertId;
      const insertedItems = [];

      for (const item of items) {
        const product = productCache[item.product_id];
        const subtotal = parseFloat(product.price) * item.quantity;
        const newStock = product.stock - item.quantity;

        await conn.execute(
          `INSERT INTO transaction_items
             (transaction_id, product_id, product_name, product_barcode, quantity, unit_price, unit_cost, discount, subtotal, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
          [
            transactionId,
            product.id,
            product.name,
            product.barcode,
            item.quantity,
            product.price,
            product.cost_price,
            subtotal,
            occurredAt,
          ],
        );

        await conn.execute("UPDATE products SET stock = ? WHERE id = ?", [
          newStock,
          product.id,
        ]);

        await conn.execute(
          `INSERT INTO stock_history (product_id, type, quantity, previous_stock, new_stock, reference, notes, created_by)
           VALUES (?, 'out', ?, ?, ?, ?, 'Terjual', ?)`,
          [
            product.id,
            item.quantity,
            product.stock,
            newStock,
            transactionCode,
            cashierName || "Kasir",
          ],
        );

        insertedItems.push({
          product_id: product.id,
          product_name: product.name,
          product_barcode: product.barcode,
          quantity: item.quantity,
          unit_price: parseFloat(product.price),
          unit_cost: parseFloat(product.cost_price || 0),
          subtotal,
          unit: product.unit || "pcs",
        });
      }

      return {
        id: transactionId,
        transaction_code: transactionCode,
        total_amount: totalAmount,
        discount_amount: discount,
        tax_amount: 0,
        final_amount: finalAmount,
        payment_method: paymentMethod || "cash",
        payment_amount: paid,
        change_amount: change,
        customer_name: customerName || "",
        cashier_name: cashierName || "Kasir",
        notes: notes || "",
        status: "completed",
        created_at: occurredAt,
        items: insertedItems,
      };
    });
  },

  findAll({ startDate, endDate, paymentMethod, limit, offset }) {
    let where = "WHERE t.status = 'completed'";
    const params = [];
    if (startDate) {
      where += " AND DATE(t.created_at) >= ?";
      params.push(startDate);
    }
    if (endDate) {
      where += " AND DATE(t.created_at) <= ?";
      params.push(endDate);
    }
    if (paymentMethod) {
      where += " AND t.payment_method = ?";
      params.push(paymentMethod);
    }

    return Promise.all([
      query(
        `SELECT COUNT(*) AS total, COALESCE(SUM(t.final_amount), 0) AS total_revenue
         FROM transactions t ${where}`,
        params,
      ).then((r) => ({
        total: r[0]?.total || 0,
        totalRevenue: Number(r[0]?.total_revenue || 0),
      })),
      query(
        `SELECT * FROM transactions t ${where} ORDER BY t.created_at DESC LIMIT ? OFFSET ?`,
        [...params, limit, offset],
      ),
    ]).then(([{ total, totalRevenue }, rows]) => ({ total, totalRevenue, rows }));
  },

  findById(id) {
    return queryOne("SELECT * FROM transactions WHERE id = ?", [id]);
  },

  findItemsByTransactionId(id) {
    return query(
      `SELECT ti.*, p.unit FROM transaction_items ti LEFT JOIN products p ON ti.product_id = p.id WHERE ti.transaction_id = ?`,
      [id],
    );
  },

  // ─── Laporan penjualan ──────────────────────────────────────────────────
  salesGroupedByPeriod(period, startDate, endDate) {
    const groupExpr =
      period === "weekly"
        ? "DATE_FORMAT(t.created_at, '%Y-W%u')"
        : period === "monthly"
          ? "DATE_FORMAT(t.created_at, '%Y-%m')"
          : "DATE(t.created_at)";
    return query(
      `SELECT ${groupExpr} AS period,
              COUNT(DISTINCT t.id)   AS transaction_count,
              SUM(t.final_amount)    AS revenue,
              AVG(t.final_amount)    AS avg_transaction,
              SUM(t.discount_amount) AS total_discount,
              SUM(t.payment_method = 'cash')  AS cash_count,
              SUM(t.payment_method = 'debit') AS debit_count,
              SUM(t.payment_method = 'qris')  AS qris_count
       FROM transactions t
       WHERE DATE(t.created_at) BETWEEN ? AND ? AND t.status = 'completed'
       GROUP BY ${groupExpr} ORDER BY period ASC`,
      [startDate, endDate],
    );
  },

  topProducts(startDate, endDate, limit = 20) {
    return query(
      `SELECT p.name, p.barcode, COALESCE(c.name,'Lainnya') AS category,
              SUM(ti.quantity) AS total_qty, SUM(ti.subtotal) AS total_revenue
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
       LEFT JOIN categories c ON p.category_id = c.id
       JOIN transactions t ON ti.transaction_id = t.id
       WHERE DATE(t.created_at) BETWEEN ? AND ? AND t.status = 'completed'
       GROUP BY p.id ORDER BY total_revenue DESC LIMIT ?`,
      [startDate, endDate, limit],
    );
  },

  revenueByCategory(startDate, endDate) {
    return query(
      `SELECT COALESCE(c.name,'Lainnya') AS category, SUM(ti.subtotal) AS revenue, SUM(ti.quantity) AS qty
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
       LEFT JOIN categories c ON p.category_id = c.id
       JOIN transactions t ON ti.transaction_id = t.id
       WHERE DATE(t.created_at) BETWEEN ? AND ? AND t.status = 'completed'
       GROUP BY c.id ORDER BY revenue DESC`,
      [startDate, endDate],
    );
  },

  salesSummary(startDate, endDate) {
    return queryOne(
      `SELECT COUNT(*) AS total_transactions, SUM(final_amount) AS total_revenue,
              AVG(final_amount) AS avg_transaction, MAX(final_amount) AS max_transaction,
              MIN(final_amount) AS min_transaction, SUM(discount_amount) AS total_discount
       FROM transactions WHERE DATE(created_at) BETWEEN ? AND ? AND status = 'completed'`,
      [startDate, endDate],
    );
  },

  // Total qty item terjual pada rentang tanggal — dipakai untuk menghitung
  // rata-rata jumlah item per transaksi (bukan rata-rata nominal Rupiah).
  itemsQtySummary(startDate, endDate) {
    return queryOne(
      `SELECT COALESCE(SUM(ti.quantity), 0) AS total_items_qty
       FROM transaction_items ti
       JOIN transactions t ON ti.transaction_id = t.id
       WHERE DATE(t.created_at) BETWEEN ? AND ? AND t.status = 'completed'`,
      [startDate, endDate],
    );
  },

  // ─── Laba per Produk — rincian keuntungan (pendapatan - HPP) per produk ───
  // HPP di sini memakai unit_cost yang tersimpan sebagai snapshot di setiap
  // transaction_items, yaitu harga modal (harga beli dari supplier) produk
  // pada saat transaksi terjadi — sehingga laporan tetap akurat walaupun
  // harga modal produk berubah di kemudian hari.
  profitByProduct(startDate, endDate) {
    return query(
      `SELECT p.id AS product_id, p.name, p.barcode, COALESCE(c.name,'Lainnya') AS category,
              SUM(ti.quantity) AS total_qty,
              SUM(ti.subtotal) AS total_revenue,
              SUM(ti.unit_cost * ti.quantity) AS total_cogs,
              SUM(ti.subtotal) - SUM(ti.unit_cost * ti.quantity) AS total_profit
       FROM transaction_items ti
       JOIN products p ON ti.product_id = p.id
       LEFT JOIN categories c ON p.category_id = c.id
       JOIN transactions t ON ti.transaction_id = t.id
       WHERE DATE(t.created_at) BETWEEN ? AND ? AND t.status = 'completed'
       GROUP BY p.id ORDER BY total_profit DESC`,
      [startDate, endDate],
    );
  },

  // ─── HPP (Harga Pokok Penjualan / COGS) untuk periode tertentu ─────────────
  costOfGoodsSold(startDate, endDate) {
    return queryOne(
      `SELECT COALESCE(SUM(ti.unit_cost * ti.quantity), 0) AS total_cogs,
              COALESCE(SUM(ti.quantity), 0) AS total_units_sold
       FROM transaction_items ti
       JOIN transactions t ON ti.transaction_id = t.id
       WHERE DATE(t.created_at) BETWEEN ? AND ? AND t.status = 'completed'`,
      [startDate, endDate],
    );
  },

  // ─── Dashboard ──────────────────────────────────────────────────────────
  dashboardToday() {
    return queryOne(`SELECT COALESCE(COUNT(*),0) AS tx_count, COALESCE(SUM(final_amount),0) AS revenue
                      FROM transactions WHERE DATE(created_at) = CURDATE() AND status = 'completed'`);
  },
  dashboardYesterday() {
    return queryOne(`SELECT COALESCE(COUNT(*),0) AS tx_count, COALESCE(SUM(final_amount),0) AS revenue
                      FROM transactions WHERE DATE(created_at) = DATE_SUB(CURDATE(), INTERVAL 1 DAY) AND status = 'completed'`);
  },
  dashboardThisMonth() {
    return queryOne(`SELECT COALESCE(COUNT(*),0) AS tx_count, COALESCE(SUM(final_amount),0) AS revenue
                      FROM transactions WHERE YEAR(created_at) = YEAR(NOW()) AND MONTH(created_at) = MONTH(NOW()) AND status = 'completed'`);
  },
  dashboardLast7Days() {
    return query(`SELECT DATE(created_at) AS date, COALESCE(COUNT(*),0) AS tx_count, COALESCE(SUM(final_amount),0) AS revenue
                   FROM transactions WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) AND status = 'completed'
                   GROUP BY DATE(created_at) ORDER BY date ASC`);
  },
};

module.exports = transactionModel;