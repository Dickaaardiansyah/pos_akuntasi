// routes/index.js
// Menggabungkan seluruh router per-domain menjadi satu router utama.
const express = require("express");
const router = express.Router();

router.use(require("./product.routes"));
router.use(require("./transaction.routes"));
router.use(require("./purchase.routes"));
router.use(require("./settings.routes"));
router.use(require("./accounting.routes"));
router.use(require("./stockOpname.routes"));
router.use(require("./stockMutation.routes"));
router.use(require("./cashRegister.routes"));
router.use(require("./journal.routes"));

module.exports = router;
