// routes/stockMutation.routes.js
const express = require("express");
const router = express.Router();
const stockMutationController = require("../controllers/stockMutationController");

router.get("/stock-mutations/jenis", stockMutationController.getJenisOptions);
router.get("/stock-mutations/summary", stockMutationController.getSummary);
router.get("/stock-mutations", stockMutationController.getMutations);

module.exports = router;
