// routes/predictionRoutes.js

const express = require("express");
const router = express.Router();
const { predictMachine } = require("../controllers/predictionController");

router.post("/", predictMachine);

module.exports = router;
