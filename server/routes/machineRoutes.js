const express = require("express");
const router = express.Router();

const {
  getRiskRanking,
  getHealthDistribution,
  getAnalyticsSummary
} = require("../controllers/machineController");

router.get("/risk-ranking", getRiskRanking);
router.get("/health-distribution", getHealthDistribution);
router.get("/analytics-summary", getAnalyticsSummary);

module.exports = router;
