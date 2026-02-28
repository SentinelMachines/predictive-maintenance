# app.py — Predictive Maintenance ML Service
# Run with: uvicorn app:app --host 0.0.0.0 --port 8000 --reload

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import joblib
import pandas as pd
import numpy as np

app = FastAPI(title="Predictive Maintenance ML Service", version="2.0")

# Allow CORS from Node backend and frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Load Models ──────────────────────────────────────────────
model          = joblib.load("model/failure_model.pkl")
iso_model      = joblib.load("model/anomaly_model.pkl")
le             = joblib.load("model/label_encoder.pkl")
feature_columns = joblib.load("model/feature_columns.pkl")

# ── Threshold map (mirrors Node backend) ────────────────────
THRESHOLDS = {
    "aggressive":   0.30,
    "balanced":     0.35,
    "conservative": 0.50,
}

# ── Request schema ───────────────────────────────────────────
class PredictRequest(BaseModel):
    # Machine identifiers
    machineId: Optional[str] = "UNKNOWN"
    Type: str                           # L / M / H

    # Sensor readings
    air_temperature: float              # Kelvin
    process_temperature: float          # Kelvin
    rotational_speed: float             # RPM
    torque: float                       # Nm
    tool_wear: float                    # minutes

    # Prediction mode
    mode: Optional[str] = "balanced"   # aggressive | balanced | conservative

# ── Health check ─────────────────────────────────────────────
@app.get("/")
def home():
    return {"status": "ok", "service": "Predictive Maintenance ML Service v2"}

# ── Main prediction endpoint ─────────────────────────────────
@app.post("/predict")
def predict(req: PredictRequest):
    # Validate mode
    mode = req.mode if req.mode in THRESHOLDS else "balanced"
    threshold = THRESHOLDS[mode]

    try:
        # Build raw row matching training column names
        raw = {
            "Air temperature [K]":      req.air_temperature,
            "Process temperature [K]":  req.process_temperature,
            "Rotational speed [rpm]":   req.rotational_speed,
            "Torque [Nm]":              req.torque,
            "Tool wear [min]":          req.tool_wear,
            "Type":                     req.Type,
        }
        df = pd.DataFrame([raw])

        # Encode machine type
        df["Type"] = le.transform([df["Type"][0]])[0]

        # Feature engineering (must match train.py exactly)
        df["temp_diff"]  = df["Process temperature [K]"] - df["Air temperature [K]"]
        df["stress"]     = df["Torque [Nm]"] * df["Rotational speed [rpm]"]
        df["wear_ratio"] = df["Tool wear [min]"] / (df["Rotational speed [rpm]"] + 1)

        # Align columns to training order
        df = df[feature_columns]

        # Prediction
        probability = float(model.predict_proba(df)[0][1])
        fri         = round(probability * 100, 2)
        anomaly     = int(iso_model.predict(df)[0])   # -1 = anomaly, 1 = normal

        # Status label
        if fri < 30:
            status = "Healthy"
        elif fri < 70:
            status = "Warning"
        else:
            status = "Critical"

        # Apply threshold for binary prediction
        prediction = 1 if probability > threshold else 0

        return {
            "machineId":          req.machineId,
            "mode":               mode,
            "threshold":          threshold,
            "failure_probability": probability,
            "FRI":                fri,
            "anomaly":            anomaly,
            "status":             status,
            "prediction":         prediction,
        }

    except ValueError as e:
        raise HTTPException(status_code=422, detail=f"Invalid input: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction failed: {str(e)}")


# ── Batch prediction endpoint ────────────────────────────────
@app.post("/predict/batch")
def predict_batch(records: list[PredictRequest]):
    return [predict(r) for r in records]
