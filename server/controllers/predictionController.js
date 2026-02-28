// controllers/predictionController.js

const callMLService = require("../services/mlService");
const MachineLog    = require("../models/MachineLog");

/**
 * POST /api/predict
 * Body: { mode, machineData }
 */
exports.predictMachine = async (req, res) => {
  try {
    const { mode = "balanced", machineData } = req.body;

    if (!machineData) {
      return res.status(400).json({ error: "machineData is required" });
    }

    // Required fields check
    const required = [
      "Type",
      "Air temperature [K]",
      "Process temperature [K]",
      "Rotational speed [rpm]",
      "Torque [Nm]",
      "Tool wear [min]",
    ];
    for (const field of required) {
      if (machineData[field] === undefined || machineData[field] === "") {
        return res.status(400).json({ error: `Missing field: ${field}` });
      }
    }

    // Call Python ML service — mode is sent directly so ML service applies threshold
    const mlResponse = await callMLService(machineData, mode);

    // mlResponse now already contains: failure_probability, FRI, anomaly,
    // status, prediction, threshold, mode
    const {
      failure_probability: probability,
      FRI:        fri,
      anomaly,
      status,
      prediction,
      threshold,
    } = mlResponse;

    // Persist to MongoDB
    const log = await MachineLog.create({
      machineId:   machineData.machineId || "UNKNOWN",
      machineData,
      mode,
      threshold,
      probability,
      FRI:         fri,
      prediction,
      status,
      anomaly,
    });

    const result = {
      machineId:   machineData.machineId || "UNKNOWN",
      mode,
      threshold,
      probability,
      FRI:         fri,
      prediction,
      status,
      anomaly,
      createdAt:   log.createdAt,
    };

    // Broadcast real-time update to all connected dashboard clients
    const io = req.app.get("io");
    if (io) {
      io.emit("prediction", result);
      if (status === "Critical") {
        io.emit("alarm", { ...result, message: `CRITICAL: Machine ${result.machineId} needs immediate attention!` });
      }
    }

    return res.json(result);

  } catch (error) {
    console.error("[predictionController]", error.message);
    return res.status(500).json({ error: error.message || "Prediction failed" });
  }
};
