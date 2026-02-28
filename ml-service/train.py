import pandas as pd
import numpy as np
import os
import joblib

from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier, IsolationForest
from sklearn.metrics import classification_report, roc_auc_score
from sklearn.preprocessing import LabelEncoder
from sklearn.utils import class_weight

# =============================
# 1. Load Dataset
# =============================
df = pd.read_csv("data/ai4i2020.csv")

# =============================
# 2. Drop Data Leakage Columns
# =============================
df = df.drop(columns=[
    "UDI", 
    "Product ID", 
    "TWF", "HDF", "PWF", "OSF", "RNF"
])

# =============================
# 3. Encode Machine Type
# =============================
le = LabelEncoder()
df["Type"] = le.fit_transform(df["Type"])

# =============================
# 4. Feature Engineering
# =============================
df["temp_diff"] = df["Process temperature [K]"] - df["Air temperature [K]"]
df["stress"] = df["Torque [Nm]"] * df["Rotational speed [rpm]"]
df["wear_ratio"] = df["Tool wear [min]"] / (df["Rotational speed [rpm]"] + 1)

# =============================
# 5. Define Features & Target
# =============================
X = df.drop("Machine failure", axis=1)
y = df["Machine failure"]

# =============================
# 6. Train Test Split
# =============================
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

# =============================
# 7. Handle Class Imbalance
# =============================
weights = class_weight.compute_class_weight(
    class_weight="balanced",
    classes=np.unique(y_train),
    y=y_train
)

class_weights = {0: weights[0], 1: weights[1]}

# =============================
# 8. Train Random Forest
# =============================
model = RandomForestClassifier(
    n_estimators=150,
    max_depth=10,
    class_weight=class_weights,
    random_state=42
)

model.fit(X_train, y_train)

# =============================
# 9. Evaluation
# =============================
y_pred = model.predict(X_test)
y_prob = model.predict_proba(X_test)[:, 1]
# Custom Threshold
threshold = 0.35
y_pred_custom = (y_prob > threshold).astype(int)

print("\nClassification Report (Threshold = 0.35)\n")
print(classification_report(y_test, y_pred_custom))




print("ROC AUC:", roc_auc_score(y_test, y_prob))

# =============================
# 10. Train Anomaly Model
# =============================
iso_model = IsolationForest(
    contamination=0.05,
    random_state=42
)

iso_model.fit(X_train)

# =============================
# 11. Save Models
# =============================
os.makedirs("model", exist_ok=True)

joblib.dump(model, "model/failure_model.pkl")
joblib.dump(iso_model, "model/anomaly_model.pkl")
joblib.dump(le, "model/label_encoder.pkl")
joblib.dump(X.columns.tolist(), "model/feature_columns.pkl")

print("\n Models saved successfully.")
