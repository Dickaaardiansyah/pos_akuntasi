// routes/stockOpname.routes.js
const express = require("express");
const router = express.Router();
const stockOpnameController = require("../controllers/stockOpnameController");

router.get(
  "/stock-opname/products",
  stockOpnameController.getProductsForOpname,
);
router.get("/stock-opname", stockOpnameController.getAllSessions);
router.post("/stock-opname", stockOpnameController.createSession);
router.get("/stock-opname/:id", stockOpnameController.getSessionById);

module.exports = router;
