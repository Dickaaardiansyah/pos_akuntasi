// routes/journal.routes.js
// Modul Jurnal Akuntansi Otomatis: Chart of Accounts, Jurnal Umum, Buku Besar,
// Neraca Saldo.
const express = require("express");
const router = express.Router();
const journalController = require("../controllers/journalController");

router.get("/journal/accounts", journalController.getAccounts);
router.post("/journal/accounts", journalController.createAccount);
router.put("/journal/accounts/:id", journalController.updateAccount);

router.get("/journal/entries", journalController.getEntries);
router.post("/journal/entries", journalController.createManualEntry);
router.get("/journal/entries/:id", journalController.getEntryDetail);
router.delete("/journal/entries/:id", journalController.deleteEntry);

router.get("/journal/ledger", journalController.getGeneralLedger);
router.get("/journal/trial-balance", journalController.getTrialBalance);

module.exports = router;
