"""
SafeEvent AI - Stage 1 model training.

Loads social_hype_dataset.csv, trains a RandomForestRegressor to predict
attendance_actual from the five social-hype features, reports honest held-out
metrics, and saves the fitted model to model.pkl.

Training happens HERE and only here. app.py never trains - it loads model.pkl
once at import and only calls .predict().

Run:  python train_model.py
"""

import os

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_PATH = os.path.join(BASE_DIR, "social_hype_dataset.csv")
MODEL_PATH = os.path.join(BASE_DIR, "model.pkl")

RANDOM_STATE = 42
TEST_SIZE = 0.20

# The single source of truth for feature order. app.py imports this exact list
# so inference can never silently reorder columns against training.
FEATURE_ORDER = [
    "capacity",
    "x_mentions",
    "insta_posts",
    "fb_rsvps",
    "sentiment_score",
]
TARGET = "attendance_actual"


def main() -> None:
    if not os.path.exists(DATASET_PATH):
        raise SystemExit(
            f"Dataset not found: {DATASET_PATH}\n"
            "Run 'python generate_dataset.py' first."
        )

    frame = pd.read_csv(DATASET_PATH)

    missing = [c for c in FEATURE_ORDER + [TARGET] if c not in frame.columns]
    if missing:
        raise SystemExit(f"Dataset is missing required columns: {missing}")

    X = frame[FEATURE_ORDER]
    y = frame[TARGET]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=TEST_SIZE, random_state=RANDOM_STATE
    )

    print(f"Training rows: {len(X_train)}   Test rows: {len(X_test)}")
    print(f"Feature order: {FEATURE_ORDER}\n")

    model = RandomForestRegressor(
        n_estimators=300,
        max_depth=None,
        min_samples_leaf=2,
        n_jobs=-1,
        random_state=RANDOM_STATE,
    )
    model.fit(X_train, y_train)

    # ------------------------------------------------------------- evaluation
    def report(label: str, X_part, y_part) -> None:
        pred = model.predict(X_part)
        mae = mean_absolute_error(y_part, pred)
        rmse = float(np.sqrt(mean_squared_error(y_part, pred)))
        r2 = r2_score(y_part, pred)
        mean_actual = float(np.mean(y_part))
        print(f"{label:<10} MAE {mae:12,.1f}   RMSE {rmse:12,.1f}   R2 {r2:7.4f}"
              f"   (MAE is {mae / mean_actual * 100:5.2f}% of mean attendance)")

    # Both are printed deliberately. The train/test gap is the honest measure of
    # how much of the test score is memorisation - hiding it would be misleading.
    report("TRAIN", X_train, y_train)
    report("TEST", X_test, y_test)

    print("\nFeature importances:")
    for name, importance in sorted(
        zip(FEATURE_ORDER, model.feature_importances_),
        key=lambda pair: pair[1],
        reverse=True,
    ):
        print(f"  {name:<18} {importance:.4f}")

    joblib.dump(
        {
            "model": model,
            "feature_order": FEATURE_ORDER,
            "target": TARGET,
            "random_state": RANDOM_STATE,
        },
        MODEL_PATH,
    )
    print(f"\nSaved model -> {MODEL_PATH}")
    print("The saved bundle carries feature_order with it, so app.py cannot "
          "load a model and feed it columns in the wrong order.")


if __name__ == "__main__":
    main()
