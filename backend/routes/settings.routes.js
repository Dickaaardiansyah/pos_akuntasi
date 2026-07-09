// routes/settings.routes.js
const express = require("express");
const router = express.Router();
const settingsController = require("../controllers/settingsController");

router.post("/auth/login", settingsController.login);

router.get("/settings", settingsController.getSettings);
router.put("/settings", settingsController.updateSettings);

router.get("/users", settingsController.getUsers);
router.post("/users", settingsController.createUser);
router.put("/users/:id", settingsController.updateUser);
router.delete("/users/:id", settingsController.deleteUser);

router.get("/export/transactions", settingsController.exportTransactionsCSV);
router.get("/export/products", settingsController.exportProductsCSV);

module.exports = router;
