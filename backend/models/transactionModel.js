// models/transactionModel.js
// ─────────────────────────────────────────────────────────────────────────────
// MODEL LAYER — akses data untuk transaksi penjualan & itemnya.
// Menyimpan snapshot cost_price di setiap item agar laporan Laba Rugi (HPP)
// tetap akurat walau harga modal produk berubah di kemudian hari.
// ─────────────────────────────────────────────────────────────────────────────
const { query, queryOne, transaction, safeInt } = require("../config/database");

// Menentukan harga satuan yang benar-benar dipakai untuk suatu item: OTOMATIS
// berdasarkan jumlah beli dibanding min_qty_wholesale produk — bukan lagi
// pilihan manual kasir. Begitu quantity mencapai/melewati min_qty_wholesale
// DAN produk itu punya harga grosir, harga grosir otomatis dipakai. Kalau
// produk tidak punya harga grosir atau jumlah belum cukup, tetap pakai
// harga eceran. price_type yang DICATAT mengikuti harga yang benar-benar
// dipakai, supaya laporan tetap akurat.
/**
 * Harga satuan untuk 1 baris item keranjang.
 * - option null/base → harga produk (ecer/grosir berdasarkan qty dalam satuan dasar)
 * - option unit dengan price → harga per satuan itu
 * - option unit tanpa price → price dasar × conversion
 * - option variant → harga varian
 *
 * Grosir dinilai terhadap qty "efektif":
 *   - unit tambahan: quantity (jumlah karung / ¼ kg)
 *   - satuan dasar: quantity (= qty_in_base)
 * min_qty_wholesale pada product_units / variants / products.
 */
function resolveItemPrice(product, quantity, option = null) {
  const qty = Number(quantity) || 0;

  if (option && option.type === "variant") {
    const retail = parseFloat(option.price);
    const wholesale = parseFloat(option.priceWholesale);
    const minQty = parseInt(option.minQtyWholesale, 10);
    if (wholesale > 0 && minQty > 0 && qty >= minQty) {
      return { unitPrice: wholesale, priceType: "wholesale" };
    }
    return { unitPrice: retail, priceType: "retail" };
  }

  if (option && option.type === "unit" && !option.isBase) {
    const factor = Number(option.conversionQty) || 1;
    let retail = parseFloat(option.price);
    if (!retail || retail <= 0) {
      retail = parseFloat(product.price) * factor;
    }
    let wholesale = parseFloat(option.priceWholesale);
    const minQty = parseInt(option.minQtyWholesale, 10);
    if (wholesale > 0 && minQty > 0 && qty >= minQty) {
      return { unitPrice: wholesale, priceType: "wholesale" };
    }
    // Fallback grosir dari harga dasar × factor jika unit tidak punya harga grosir sendiri
    if ((!wholesale || wholesale <= 0) && product.price_wholesale) {
      const baseMin = parseInt(product.min_qty_wholesale, 10);
      const qtyInBase = qty * factor;
      if (baseMin > 0 && qtyInBase >= baseMin) {
        return {
          unitPrice: parseFloat(product.price_wholesale) * factor,
          priceType: "wholesale",
        };
      }
    }
    return { unitPrice: retail, priceType: "retail" };
  }

  // Satuan dasar / tanpa opsi
  const wholesale = parseFloat(product.price_wholesale);
  const minQty = parseInt(product.min_qty_wholesale, 10);
  if (wholesale > 0 && minQty > 0 && qty >= minQty) {
    return { unitPrice: wholesale, priceType: "wholesale" };
  }
  return { unitPrice: parseFloat(product.price), priceType: "retail" };
}

/** Normalisasi opsi dari payload checkout (frontend). */
function normalizeOption(raw) {
  if (!raw || raw.type === "none" || !raw.type) {
    return {
      type: "none",
      id: null,
      label: null,
      conversionQty: 1,
      isBase: true,
      price: null,
      priceWholesale: null,
      minQtyWholesale: null,
    };
  }
  return {
    type: raw.type, // 'unit' | 'variant'
    id: raw.id != null ? Number(raw.id) : null,
    label: raw.label || null,
    conversionQty: Number(raw.conversion_qty ?? raw.conversionQty) || 1,
    isBase:
      !!raw.isBase ||
      (raw.type === "unit" && (raw.id == null || raw.id === "")),
    price: raw.price != null ? Number(raw.price) : null,
    priceWholesale:
      raw.price_wholesale != null
        ? Number(raw.price_wholesale)
        : raw.priceWholesale != null
          ? Number(raw.priceWholesale)
          : null,
    minQtyWholesale:
      raw.min_qty_wholesale != null
        ? Number(raw.min_qty_wholesale)
        : raw.minQtyWholesale != null
          ? Number(raw.minQtyWholesale)
          : null,
  };
}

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
    customerId,
    cashierName,
    discountAmount,
    notes,
    transactionCode,
    occurredAt,
    openBill, // { invoiceCode, dueDate, invoiceDate } — hanya diisi jika paymentMethod === 'open_bill'
  }) {
    return transaction(async (conn) => {
      const productCache = {};
      // Siapkan opsi + qty_in_base per baris (boleh desimal)
      const prepared = items.map((item) => {
        const quantity = Number(item.quantity);
        if (!Number.isFinite(quantity) || quantity <= 0) {
          throw new Error("Jumlah item tidak valid");
        }
        const option = normalizeOption(
          item.option || {
            type: item.option_type,
            id: item.option_id,
            label: item.option_label,
            conversion_qty: item.conversion_qty,
            price: item.option_price,
            price_wholesale: item.option_price_wholesale,
            min_qty_wholesale: item.option_min_qty_wholesale,
          },
        );
        const factor = Number(option.conversionQty) || 1;
        if (factor <= 0) throw new Error("Faktor konversi satuan tidak valid");
        const qtyInBase = Math.round(quantity * factor * 1000) / 1000; // 3 desimal
        return { item, quantity, option, qtyInBase };
      });

      for (const row of prepared) {
        const pid = row.item.product_id;
        if (!productCache[pid]) {
          const [rows] = await conn.execute(
            "SELECT * FROM products WHERE id = ? AND is_active = 1 FOR UPDATE",
            [pid],
          );
          const product = rows[0];
          if (!product) throw new Error(`Produk ID ${pid} tidak ditemukan`);
          productCache[pid] = product;
        }
      }

      // Agregasi kebutuhan stok per produk (beberapa baris bisa produk sama, satuan beda)
      const needByProduct = {};
      for (const row of prepared) {
        const pid = row.item.product_id;
        needByProduct[pid] = (needByProduct[pid] || 0) + row.qtyInBase;
      }
      for (const [pid, need] of Object.entries(needByProduct)) {
        const product = productCache[pid];
        const stock = Number(product.stock);
        if (stock < need - 0.0005) {
          throw new Error(
            `Stok ${product.name} tidak mencukupi. Butuh ${need} ${product.unit || ""}, tersedia: ${stock}`,
          );
        }
      }

      let totalAmount = 0;
      for (const row of prepared) {
        const product = productCache[row.item.product_id];
        const { unitPrice } = resolveItemPrice(
          product,
          row.quantity,
          row.option,
        );
        totalAmount += unitPrice * row.quantity;
      }

      const discount = parseFloat(discountAmount) || 0;
      const finalAmount = totalAmount - discount;
      const isOpenBill = paymentMethod === "open_bill";

      // Open Bill: pembayaran di kasir bersifat DP (boleh 0 s/d total, sisanya
      // jadi piutang). Metode lain: harus dibayar lunas di kasir seperti biasa.
      const paid = isOpenBill
        ? Math.min(parseFloat(paymentAmount) || 0, finalAmount)
        : parseFloat(paymentAmount) || finalAmount;
      const change = isOpenBill ? 0 : paid - finalAmount;
      if (!isOpenBill && paid < finalAmount)
        throw new Error("Jumlah pembayaran kurang dari total");
      if (isOpenBill && parseFloat(paymentAmount) > finalAmount)
        throw new Error("Jumlah DP tidak boleh melebihi total tagihan");
      if (isOpenBill && !customerName)
        throw new Error("Pelanggan wajib dipilih untuk transaksi Open Bill");

      const [txResult] = await conn.execute(
        `INSERT INTO transactions
           (transaction_code, total_amount, discount_amount, tax_amount, final_amount,
            payment_method, payment_amount, change_amount, customer_name, customer_id, cashier_name, notes, status, created_at)
         VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?)`,
        [
          transactionCode,
          totalAmount,
          discount,
          finalAmount,
          paymentMethod || "cash",
          paid,
          change,
          customerName || "",
          customerId || null,
          cashierName || "Kasir",
          notes || "",
          occurredAt,
        ],
      );

      const transactionId = txResult.insertId;
      const insertedItems = [];

      for (const row of prepared) {
        const product = productCache[row.item.product_id];
        const { quantity, option, qtyInBase } = row;
        const { unitPrice, priceType } = resolveItemPrice(
          product,
          quantity,
          option,
        );
        const subtotal = unitPrice * quantity;
        const prevStock = Number(product.stock);
        const newStock = Math.round((prevStock - qtyInBase) * 1000) / 1000;

        // unit_cost = modal per 1 qty baris (cost dasar × conversion)
        // supaya laporan yang pakai unit_cost * quantity tetap = HPP benar
        const costPerBase = parseFloat(product.cost_price) || 0;
        const unitCost =
          Math.round(costPerBase * (Number(option.conversionQty) || 1) * 100) /
          100;

        const optionType =
          option.type === "unit" || option.type === "variant"
            ? option.type
            : "none";
        const optionLabel =
          option.label || (optionType === "none" ? product.unit || null : null);

        await conn.execute(
          `INSERT INTO transaction_items
             (transaction_id, product_id, product_name, product_barcode, quantity,
              unit_price, price_type, option_type, option_id, option_label, conversion_qty,
              unit_cost, discount, subtotal, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
          [
            transactionId,
            product.id,
            product.name,
            product.barcode,
            quantity,
            unitPrice,
            priceType,
            optionType,
            option.id,
            optionLabel,
            Number(option.conversionQty) || 1,
            unitCost,
            subtotal,
            occurredAt,
          ],
        );

        await conn.execute("UPDATE products SET stock = ? WHERE id = ?", [
          newStock,
          product.id,
        ]);
        product.stock = newStock; // update cache jika produk muncul lagi di baris berikutnya

        await conn.execute(
          `INSERT INTO stock_history (product_id, type, quantity, previous_stock, new_stock, reference, notes, created_by)
           VALUES (?, 'out', ?, ?, ?, ?, ?, ?)`,
          [
            product.id,
            qtyInBase,
            prevStock,
            newStock,
            transactionCode,
            optionLabel ? `Terjual (${quantity} ${optionLabel})` : "Terjual",
            cashierName || "Kasir",
          ],
        );

        insertedItems.push({
          product_id: product.id,
          product_name: product.name,
          product_barcode: product.barcode,
          quantity,
          unit_price: unitPrice,
          price_type: priceType,
          option_type: optionType,
          option_id: option.id,
          option_label: optionLabel,
          conversion_qty: Number(option.conversionQty) || 1,
          unit_cost: unitCost,
          subtotal,
          unit: optionLabel || product.unit || "pcs",
        });
      }

      let receivable = null;
      if (isOpenBill && openBill) {
        // Sisa piutang = total tagihan - DP yang sudah dibayar di kasir.
        // Faktur langsung masuk ke daftar Open Bill (Piutang), tertaut ke
        // transaction_id ini, dalam transaksi DB yang sama dengan penjualan
        // & pengurangan stok — supaya tidak ada faktur yang "hilang" kalau
        // salah satu langkah gagal.
        const status =
          paid >= finalAmount ? "lunas" : paid > 0 ? "sebagian" : "belum_lunas";
        const [recResult] = await conn.execute(
          `INSERT INTO receivables
             (invoice_code, customer_id, customer_name, transaction_id, amount, paid_amount,
              invoice_date, due_date, status, notes, recorded_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            openBill.invoiceCode,
            customerId || null,
            customerName,
            transactionId,
            finalAmount,
            paid,
            openBill.invoiceDate,
            openBill.dueDate,
            status,
            `Open Bill dari transaksi ${transactionCode}`,
            cashierName || "Kasir",
          ],
        );
        receivable = {
          id: recResult.insertId,
          invoice_code: openBill.invoiceCode,
          amount: finalAmount,
          paid_amount: paid,
          due_date: openBill.dueDate,
          status,
        };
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
        customer_id: customerId || null,
        cashier_name: cashierName || "Kasir",
        notes: notes || "",
        status: "completed",
        receivable,
        created_at: occurredAt,
        items: insertedItems,
      };
    });
  },

  // Riwayat Transaksi TIDAK menampilkan transaksi Open Bill — transaksi ini
  // sudah punya tempatnya sendiri di halaman Piutang/Open Bill (tabel
  // receivables), jadi tidak perlu dobel muncul di daftar riwayat transaksi
  // biasa. Transaksi tetap tersimpan penuh di tabel `transactions` (stok,
  // jurnal, dsb tetap jalan seperti biasa) — hanya query LIST ini yang
  // menyaringnya keluar.
  findAll({ startDate, endDate, paymentMethod, limit, offset }) {
    let where =
      "WHERE t.status = 'completed' AND t.payment_method != 'open_bill'";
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
        `SELECT * FROM transactions t ${where} ORDER BY t.created_at DESC LIMIT ${safeInt(limit, 50)} OFFSET ${safeInt(offset, 0)}`,
        params,
      ),
    ]).then(([{ total, totalRevenue }, rows]) => ({
      total,
      totalRevenue,
      rows,
    }));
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
       GROUP BY p.id ORDER BY total_revenue DESC LIMIT ${safeInt(limit, 20)}`,
      [startDate, endDate],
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

  // ─── Laporan Penjualan berdasarkan Pelanggan ───────────────────────────
  // Semua transaksi tanpa pelanggan terdaftar (customer_id NULL — dijual ke
  // pelanggan umum/walk-in) digabung jadi satu baris "Pelanggan Umum",
  // supaya tidak pecah jadi banyak baris hanya karena nama yang diketik
  // kasir berbeda-beda. Pelanggan yang tercatat (customer_id terisi)
  // dikelompokkan per ID, bukan per nama, supaya tetap akurat walau nama
  // pelanggan diubah di kemudian hari.
  salesByCustomer(startDate, endDate) {
    return query(
      `SELECT
          CASE WHEN t.customer_id IS NULL THEN 0 ELSE t.customer_id END AS customer_id,
          CASE WHEN t.customer_id IS NULL THEN 'Pelanggan Umum' ELSE MAX(t.customer_name) END AS customer_name,
          COUNT(*) AS transaction_count,
          SUM(t.final_amount) AS total_revenue,
          SUM(t.discount_amount) AS total_discount,
          AVG(t.final_amount) AS avg_transaction,
          MAX(t.created_at) AS last_transaction_at
       FROM transactions t
       WHERE DATE(t.created_at) BETWEEN ? AND ? AND t.status = 'completed'
       GROUP BY CASE WHEN t.customer_id IS NULL THEN 0 ELSE t.customer_id END
       ORDER BY total_revenue DESC`,
      [startDate, endDate],
    );
  },

  // Qty & HPP per pelanggan — query terpisah dari salesByCustomer supaya
  // JOIN ke transaction_items (satu transaksi bisa banyak item) tidak
  // menggandakan SUM(final_amount) dkk. pada query header di atas.
  cogsByCustomer(startDate, endDate) {
    return query(
      `SELECT
          CASE WHEN t.customer_id IS NULL THEN 0 ELSE t.customer_id END AS customer_id,
          COALESCE(SUM(ti.quantity), 0) AS total_qty,
          COALESCE(SUM(ti.unit_cost * ti.quantity), 0) AS total_cogs
       FROM transaction_items ti
       JOIN transactions t ON ti.transaction_id = t.id
       WHERE DATE(t.created_at) BETWEEN ? AND ? AND t.status = 'completed'
       GROUP BY CASE WHEN t.customer_id IS NULL THEN 0 ELSE t.customer_id END`,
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
  // Minggu berjalan (Senin–Minggu, mengikuti standar ISO/lokal Indonesia).
  dashboardThisWeek() {
    return queryOne(`SELECT COALESCE(COUNT(*),0) AS tx_count, COALESCE(SUM(final_amount),0) AS revenue
                      FROM transactions
                      WHERE YEARWEEK(created_at, 1) = YEARWEEK(CURDATE(), 1) AND status = 'completed'`);
  },
  dashboardLast7Days() {
    return query(`SELECT DATE(created_at) AS date, COALESCE(COUNT(*),0) AS tx_count, COALESCE(SUM(final_amount),0) AS revenue
                   FROM transactions WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) AND status = 'completed'
                   GROUP BY DATE(created_at) ORDER BY date ASC`);
  },
  // Riwayat pendapatan/transaksi harian untuk rentang N hari terakhir — dipakai
  // oleh selector rentang waktu pada grafik dashboard (mis. 7/14/30 hari).
  dashboardRevenueHistory(days) {
    const safeDays = Number.isFinite(days) && days > 0 ? Math.floor(days) : 7;
    return query(
      `SELECT DATE(created_at) AS date, COALESCE(COUNT(*),0) AS tx_count, COALESCE(SUM(final_amount),0) AS revenue
       FROM transactions WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY) AND status = 'completed'
       GROUP BY DATE(created_at) ORDER BY date ASC`,
      [safeDays],
    );
  },
  // Riwayat pendapatan/transaksi harian untuk rentang tanggal BEBAS (custom
  // range, tahun tertentu, dsb) — dipakai oleh filter tanggal fleksibel pada
  // dashboard (beda dengan dashboardRevenueHistory yang selalu N hari terakhir
  // dari hari ini).
  revenueHistoryRange(startDate, endDate) {
    return query(
      `SELECT DATE(created_at) AS date, COALESCE(COUNT(*),0) AS tx_count, COALESCE(SUM(final_amount),0) AS revenue
       FROM transactions WHERE DATE(created_at) BETWEEN ? AND ? AND status = 'completed'
       GROUP BY DATE(created_at) ORDER BY date ASC`,
      [startDate, endDate],
    );
  },
};

module.exports = transactionModel;
