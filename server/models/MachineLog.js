const mongoose = require("mongoose");

const machineLogSchema = new mongoose.Schema({
  machineId: String,  
    machineData: Object,
  mode: String,
  threshold: Number,
  probability: Number,
  FRI: Number,
  prediction: Number,
  status: String,
  anomaly: Number,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("MachineLog", machineLogSchema);
