# SENTINEL — Predictive Maintenance System

## Architecture

```
dashboard.html  →  Node (port 5000)  →  Python FastAPI (port 8000)  →  Random Forest / IsolationForest
                        ↕                        ↕
                   MongoDB 27017          model/*.pkl
```

---

## 1. Python ML Service (FastAPI)

```
ml-service/
├── app.py              ← updated (use this version)
├── requirements.txt
├── train.py
└── model/
    ├── failure_model.pkl
    ├── anomaly_model.pkl
    ├── feature_columns.pkl
    └── label_encoder.pkl
```

### Setup & Run

```bash
cd ml-service
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8000 --reload
```

Test:
```bash
curl -X POST http://localhost:8000/predict \
  -H "Content-Type: application/json" \
  -d '{
    "machineId": "MCH-001",
    "Type": "M",
    "air_temperature": 298.1,
    "process_temperature": 308.6,
    "rotational_speed": 1551,
    "torque": 42.8,
    "tool_wear": 0,
    "mode": "balanced"
  }'
```

### What changed in app.py
- **Pydantic model** with proper field names (`air_temperature`, not `"Air temperature [K]"`) — avoids JSON key issues
- **Mode + threshold** logic lives in ML service (mode is forwarded from Node)
- **Status label** computed here (`Healthy` / `Warning` / `Critical`)
- **CORS** enabled for all origins
- Batch endpoint added: `POST /predict/batch`

---

## 2. Node Backend (Express + Socket.IO)

```
server/
├── app.js                        ← updated (Socket.IO added)
├── package.json                  ← updated (socket.io dependency)
├── config/
│   ├── db.js
│   └── thresholds.js
├── controllers/
│   ├── predictionController.js   ← updated (socket broadcast)
│   └── machineController.js      ← updated (2 new endpoints)
├── models/
│   └── MachineLog.js
├── routes/
│   ├── predictionRoutes.js
│   └── machineRoutes.js          ← updated (2 new routes)
└── services/
    └── mlService.js              ← updated (field name mapping)
```

### Setup & Run

```bash
cd server
npm install
node app.js          # or: npm run dev  (with nodemon)
```

### Environment variables (.env)

```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/predictive_maintenance
ML_SERVICE_URL=http://127.0.0.1:8000
```

### API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/predict` | Run prediction, save to DB, broadcast via WS |
| GET | `/api/machines/risk-ranking` | Latest prediction per machine, sorted by FRI |
| GET | `/api/machines/health-distribution` | Count of Healthy/Warning/Critical machines |
| GET | `/api/machines/analytics-summary` | KPIs: total, avgFRI, counts per status |
| GET | `/api/machines/logs?limit=50` | Recent log entries |
| GET | `/api/machines/:id/history?limit=20` | History for a specific machine |

### What changed
- **mlService.js**: Maps frontend field names → ML service snake_case fields; forwards `mode`
- **predictionController.js**: Broadcasts `prediction` and `alarm` events via Socket.IO
- **machineController.js**: Added `getMachineHistory` and `getRecentLogs`
- **app.js**: Socket.IO server setup, `io` attached to `app`

---

## 3. Frontend Dashboard

Single HTML file. Open directly in a browser — no build step needed.

```bash
open dashboard.html
# or serve it:
npx serve .
```

### Editable field in the UI
The **API URL** input defaults to `http://localhost:5000`. Change it if your Node server runs elsewhere.

### Features
- **Mode switcher** (Aggressive / Balanced / Conservative) — sends mode to Node → ML service
- **Real-time charts**: Failure probability timeline, FRI gauge, sensor radar, FRI bar trend
- **Fleet analytics**: Health distribution pie + risk ranking table (pulled from MongoDB via Node)
- **Socket.IO**: Receives `prediction` and `alarm` events pushed from Node server
- **Alarm system**: Flashing banner + audio (Web Audio API) when status = Critical
- **Prediction log**: Last 15 runs with full details

---

## Data Flow (one prediction cycle)

```
1. User fills form, clicks "Run Prediction"
2. dashboard.html  →  POST /api/predict  (Node, port 5000)
         body: { mode: "balanced", machineData: { Type, temperatures, rpm, torque, wear } }

3. Node  →  POST /predict  (Python FastAPI, port 8000)
         body: { machineId, Type, air_temperature, process_temperature,
                 rotational_speed, torque, tool_wear, mode }

4. Python: encodes Type, engineers features, runs Random Forest + IsolationForest
         returns: { failure_probability, FRI, anomaly, status, prediction, threshold, mode }

5. Node: saves to MongoDB MachineLog, broadcasts via Socket.IO
         returns same payload to dashboard

6. Dashboard: updates all charts, stat cards, log, status ring
              triggers alarm if status === "Critical"
```
