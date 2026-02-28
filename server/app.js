// app.js — Predictive Maintenance Node Backend

const express   = require("express");
const cors      = require("cors");
const http      = require("http");
const { Server } = require("socket.io");
require("dotenv").config();

const connectDB         = require("./config/db");
const predictionRoutes  = require("./routes/predictionRoutes");
const machineRoutes     = require("./routes/machineRoutes");

const app    = express();
const server = http.createServer(app);

// ── Socket.IO setup ──────────────────────────────────────────
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

// Make `io` available to controllers via app locals
app.set("io", io);

io.on("connection", (socket) => {
  console.log("[WS] Client connected:", socket.id);
  socket.on("disconnect", () => {
    console.log("[WS] Client disconnected:", socket.id);
  });
});

// ── Connect DB ───────────────────────────────────────────────
connectDB();

// ── Middleware ───────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Routes ───────────────────────────────────────────────────
app.use("/api/predict",  predictionRoutes);
app.use("/api/machines", machineRoutes);

// ── Health check ─────────────────────────────────────────────
app.get("/", (req, res) => {
  res.json({ status: "ok", service: "Predictive Maintenance Node Backend v2" });
});

// ── Start ────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});
