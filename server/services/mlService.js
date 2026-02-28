// services/mlService.js
// Calls the Python FastAPI ML service and returns standardised prediction data

const axios = require("axios");

const ML_BASE_URL = process.env.ML_SERVICE_URL || "http://127.0.0.1:8000";

/**
 * @param {object} machineData  - Fields from the frontend form
 * @param {string} mode         - "aggressive" | "balanced" | "conservative"
 * @returns {Promise<object>}   - ML service response
 */
const callMLService = async (machineData, mode = "balanced") => {
  // Map frontend field names → ML service schema
  const payload = {
    machineId:           machineData.machineId   || "UNKNOWN",
    Type:                machineData.Type,
    air_temperature:     Number(machineData["Air temperature [K]"]),
    process_temperature: Number(machineData["Process temperature [K]"]),
    rotational_speed:    Number(machineData["Rotational speed [rpm]"]),
    torque:              Number(machineData["Torque [Nm]"]),
    tool_wear:           Number(machineData["Tool wear [min]"]),
    mode,
  };

  try {
    const response = await axios.post(`${ML_BASE_URL}/predict`, payload, {
      timeout: 10000,
    });
    return response.data;
  } catch (error) {
    const detail =
      error.response?.data?.detail ||
      error.message ||
      "Unknown ML service error";
    throw new Error(`ML Service Error: ${detail}`);
  }
};

module.exports = callMLService;
