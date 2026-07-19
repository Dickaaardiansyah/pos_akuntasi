// routes/cashRegister.routes.js
// Modul Kas Kecil (Cash Register): buka/tutup kas & pencatatan cash in/out.
const express = require("express");
const router = express.Router();
const cashRegisterController = require("../controllers/cashRegisterController");

router.get(
  "/cash-register/cash-out-categories",
  cashRegisterController.getCashOutCategories,
);
router.get(
  "/cash-register/cash-in-categories",
  cashRegisterController.getCashInCategories,
);

router.get("/cash-register/active", cashRegisterController.getActiveShift);
router.post("/cash-register/open", cashRegisterController.openShift);
router.post("/cash-register/:id/close", cashRegisterController.closeShift);

router.post("/cash-register/movements", cashRegisterController.createMovement);
router.delete(
  "/cash-register/movements/:id",
  cashRegisterController.deleteMovement,
);

router.get("/cash-register/history", cashRegisterController.getHistory);
router.get("/cash-register/:id", cashRegisterController.getShiftDetail);

module.exports = router;
