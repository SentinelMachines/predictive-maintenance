// controllers/machineController.js

const MachineLog = require("../models/MachineLog");

/*
===========================================
1️⃣  Risk Ranking (Latest per Machine)
===========================================
*/
exports.getRiskRanking = async (req, res) => {
  try {
    const machines = await MachineLog.aggregate([
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$machineId",
          latestRecord: { $first: "$$ROOT" }
        }
      },
      { $replaceRoot: { newRoot: "$latestRecord" } },
      { $sort: { FRI: -1 } }
    ]);

    res.json(machines);

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch risk ranking" });
  }
};


/*
===========================================
2️⃣  Health Distribution (Pie Chart Data)
===========================================
*/
exports.getHealthDistribution = async (req, res) => {
  try {
    const distribution = await MachineLog.aggregate([
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$machineId",
          latestRecord: { $first: "$$ROOT" }
        }
      },
      { $replaceRoot: { newRoot: "$latestRecord" } },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 }
        }
      }
    ]);

    // Ensure all statuses exist
    const result = {
      Healthy: 0,
      Warning: 0,
      Critical: 0
    };

    distribution.forEach(item => {
      result[item._id] = item.count;
    });

    res.json(result);

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch health distribution" });
  }
};


/*
===========================================
3️⃣  Analytics Summary (Dashboard KPIs)
===========================================
*/
exports.getAnalyticsSummary = async (req, res) => {
  try {
    const machines = await MachineLog.aggregate([
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$machineId",
          latestRecord: { $first: "$$ROOT" }
        }
      },
      { $replaceRoot: { newRoot: "$latestRecord" } }
    ]);

    const totalMachines = machines.length;

    const avgFRI =
      machines.reduce((sum, m) => sum + m.FRI, 0) /
      (totalMachines || 1);

    const criticalCount = machines.filter(
      m => m.status === "Critical"
    ).length;

    const warningCount = machines.filter(
      m => m.status === "Warning"
    ).length;

    const healthyCount = machines.filter(
      m => m.status === "Healthy"
    ).length;

    res.json({
      totalMachines,
      avgFRI: Number(avgFRI.toFixed(2)),
      criticalCount,
      warningCount,
      healthyCount
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch analytics summary" });
  }
};
