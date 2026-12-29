import math
import os

import joblib
import numpy as np
import pandas as pd
from flask import Flask, jsonify, request

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "model.pkl")

# Fallback only; the real order is read from the saved bundle below.
DEFAULT_FEATURE_ORDER = [
    "capacity", "x_mentions", "insta_posts", "fb_rsvps", "sentiment_score",
]

# Stage 2 risk weights. These names are exactly the four values the SafeEvent
# database allows: ZoneRequest enforces @Pattern("LOW|MEDIUM|HIGH|CRITICAL")
# and ZoneService.deriveRiskLevel() only ever produces these. An unrecognised
# value degrades to LOW rather than failing the whole prediction.
RISK_WEIGHTS = {"LOW": 1.0, "MEDIUM": 1.5, "HIGH": 2.0, "CRITICAL": 3.0}
DEFAULT_RISK_WEIGHT = 1.0

# Resource baselines.
#
# Staff-first on purpose. Paid staff are trained, carry authority and actually
# turn up; volunteers supplement them and their attendance is not guaranteed.
# A model that asks for more volunteers than staff would be planning for the
# crowd to be managed mostly by people who might not arrive.
#
# These are the ratios SafeEvent already used for its initial estimate at event
# creation (EventService.STAFF_RATIO / VOLUNTEER_RATIO), so the figure shown
# before a prediction and the figure shown after it are now on the same scale.
STAFF_RATIO = 0.07          # staffRequired      = round(attendance * 0.07)
VOLUNTEER_RATIO = 0.03      # volunteersRequired = round(attendance * 0.03)

# Never return 0 people for an event that has anyone attending at all.
MIN_STAFF_PER_ZONE = 1      # no zone may be left completely unstaffed

# Crowd-density bands. These thresholds and the exact strings "High"/"Medium"/
# "Low" match what the events.crowd_density column already stores and what the
# React modal renders as text. Returning a float here would break both.
DENSITY_HIGH = 0.85
DENSITY_MEDIUM = 0.60

# Confidence is clamped into the same 55..97 band the previous heuristic
# produced, so the existing ConfidenceRing component behaves identically.
CONFIDENCE_FLOOR = 0.55
CONFIDENCE_CEILING = 0.97

MAX_CAPACITY = 5_000_000  # sanity bound; rejects typos like 5e12

app = Flask(__name__)

# --------------------------------------------------------------- model load
# Loaded once at import. A request never triggers training.
_model = None
_feature_order = DEFAULT_FEATURE_ORDER
_model_error = None

try:
    _bundle = joblib.load(MODEL_PATH)
    if isinstance(_bundle, dict) and "model" in _bundle:
        _model = _bundle["model"]
        _feature_order = _bundle.get("feature_order", DEFAULT_FEATURE_ORDER)
    else:
        # Tolerates a bare estimator pickle from an older train_model.py.
        _model = _bundle
except FileNotFoundError:
    _model_error = (
        f"model.pkl not found at {MODEL_PATH}. "
        "Run 'python generate_dataset.py' then 'python train_model.py'."
    )
except Exception as exc:  # noqa: BLE001 - surfaced via /health, never crashes boot
    _model_error = f"Failed to load model.pkl: {exc}"


class BadRequest(Exception):
    """Client-side validation failure -> HTTP 400."""

    def __init__(self, message: str, detail: str = ""):
        super().__init__(message)
        self.message = message
        self.detail = detail


# ------------------------------------------------------------- Stage 1 input
def simulate_social_metrics(capacity: int, seed: int) -> dict:
    """
    Produce the four social-media hype features for one event.

    THESE ARE SIMULATED. No Instagram, X/Twitter or Facebook API is contacted.
    This function is the single seam where real API figures would be dropped in
    later: return the same four keys from a real client and nothing downstream
    changes.

    The generative form deliberately mirrors generate_dataset.py, so inference
    inputs land inside the distribution the RandomForest was trained on. Feeding
    it out-of-distribution values would produce confident nonsense.

    Determinism: the RNG is seeded from the request itself (see request_seed).
    Different events therefore get different hype figures - a large stadium show
    generates far more chatter than a small seminar - but predicting the *same*
    event twice returns the same number. That matters because an organiser has
    to defend the figure, and a prediction that changes on every click cannot be
    defended. Variation lives across events, not across clicks.
    """
    rng = np.random.default_rng(seed)

    hype = float(rng.lognormal(mean=0.0, sigma=0.55))
    x_rate = float(np.clip(rng.normal(1.45, 0.55), 0.15, None))
    ig_rate = float(np.clip(rng.normal(0.40, 0.18), 0.03, None))
    fb_rate = float(np.clip(rng.normal(0.34, 0.13), 0.03, None))

    x_mentions = round(capacity * x_rate * hype)
    insta_posts = round(capacity * ig_rate * hype)
    fb_rsvps = min(round(capacity * fb_rate * hype), round(capacity * 1.15))
    sentiment_score = float(np.clip(rng.normal(0.28, 0.34), -1.0, 1.0))

    return {
        "x_mentions": int(x_mentions),
        "insta_posts": int(insta_posts),
        "fb_rsvps": int(fb_rsvps),
        # Documented range: -1.0 (hostile) .. +1.0 (enthusiastic).
        "sentiment_score": round(sentiment_score, 4),
    }


def request_seed(capacity: int, zones: list) -> int:
    """
    Stable seed derived from the event's own shape: capacity plus every zone's
    id, capacity and risk level. Two different events almost never collide;
    the same event always reproduces. Edit a zone and the prediction legitimately
    changes, which is the behaviour you want.
    """
    parts = [str(capacity)]
    for zone in zones:
        parts.append(f"{zone['id']}:{zone['capacity']}:{zone['risk_level']}")
    # Python's hash() is salted per process; zlib.crc32 is stable across restarts.
    import zlib
    return zlib.crc32("|".join(parts).encode("utf-8"))


# ------------------------------------------------------------ Stage 1 output
def predict_attendance(capacity: int, features: dict) -> tuple:
    """
    Returns (attendance, confidence_percent).

    Confidence proxy
    ----------------
    A RandomForestRegressor does NOT provide a calibrated confidence. This is
    explicitly a proxy for ENSEMBLE AGREEMENT, not for predictive accuracy:

        preds = prediction from each individual tree
        cv    = std(preds) / max(mean(preds), 1)        coefficient of variation
        conf  = clip(1 - 2*cv, 0.55, 0.97) * 100

    When the trees agree closely the spread is small and confidence is high;
    when they disagree the figure drops. It is bounded to 55..97 so it stays in
    the range the rest of SafeEvent already displays. It is not a probability
    and is labelled as such wherever it appears.
    """
    row = pd.DataFrame([{**features, "capacity": capacity}])[_feature_order]

    # Per-tree predictions drive both the point estimate and the spread.
    tree_preds = np.array([tree.predict(row.values)[0] for tree in _model.estimators_])
    mean_pred = float(np.mean(tree_preds))
    std_pred = float(np.std(tree_preds))

    cv = std_pred / max(mean_pred, 1.0)
    confidence = float(np.clip(1.0 - 2.0 * cv, CONFIDENCE_FLOOR, CONFIDENCE_CEILING))

    # Output constraints: never negative, and never absurdly above the venue.
    # The 1.02 ceiling is the same mild overshoot allowance the training data
    # contains (standing room / gate-crashing), not an arbitrary cap.
    attendance = int(round(max(0.0, min(mean_pred, capacity * 1.02))))

    return attendance, int(round(confidence * 100))


# ------------------------------------------------------ Stage 2 optimisation
def allocate(total: int, zones: list, minimum_per_zone: int = 0) -> dict:
    """
    Distribute `total` resources across `zones` proportionally to

        zone_score = max(zone_capacity, 1) * risk_weight(risk_level)

    A 1,000-capacity HIGH zone scores 2,000 against a 1,000-capacity LOW zone's
    1,000, so it receives exactly double - larger zones AND riskier zones pull
    more resource, and a large high-risk zone pulls the most of all.

    minimum_per_zone
    ----------------
    A floor applied BEFORE the proportional split. Used for staff, where a
    purely proportional answer can hand a small low-risk zone 0 people - which
    is arithmetically correct and operationally unacceptable, because it means
    a zone of the venue with nobody posted to it.

    When the total is too small to give every zone the floor, the floor goes to
    the highest-scoring zones first and the rest fall back to proportional. That
    degrades sensibly instead of failing.

    Rounding: floor(remaining * share), then hand out what is left one unit at a
    time to the highest-scoring zones (ties broken by lower zone id).
    sum(result.values()) == total is guaranteed for every input, including when
    the floor is applied - naive rounding does not give you that.

    This is an optimisation heuristic built for an academic prototype. It is not
    a validated emergency-management standard.
    """
    if not zones or total <= 0:
        return {zone["id"]: 0 for zone in zones}

    scores = {
        zone["id"]: max(zone["capacity"], 1) * RISK_WEIGHTS.get(
            zone["risk_level"], DEFAULT_RISK_WEIGHT
        )
        for zone in zones
    }
    score_sum = sum(scores.values())
    priority = sorted(zones, key=lambda z: (-scores[z["id"]], z["id"]))

    # Step 1 - guaranteed floor, highest-priority zones first.
    allocation = {zone["id"]: 0 for zone in zones}
    reserved = 0
    if minimum_per_zone > 0:
        for zone in priority:
            if reserved + minimum_per_zone > total:
                break
            allocation[zone["id"]] = minimum_per_zone
            reserved += minimum_per_zone

    # Step 2 - proportional split of whatever is left.
    remaining = total - reserved
    for zone in zones:
        share = scores[zone["id"]] / score_sum
        allocation[zone["id"]] += int(math.floor(remaining * share))

    # Step 3 - distribute the rounding remainder so the totals match exactly.
    remainder = total - sum(allocation.values())
    index = 0
    while remainder > 0:
        allocation[priority[index % len(priority)]["id"]] += 1
        remainder -= 1
        index += 1

    return allocation


# --------------------------------------------------------------- validation
def parse_capacity(payload: dict) -> int:
    if "capacity" not in payload:
        raise BadRequest("'capacity' is required")

    raw = payload["capacity"]
    if isinstance(raw, bool) or not isinstance(raw, (int, float)):
        raise BadRequest("'capacity' must be a number",
                         f"received {type(raw).__name__}")
    if math.isnan(raw) or math.isinf(raw):
        raise BadRequest("'capacity' must be a finite number")
    capacity = int(raw)
    if capacity <= 0:
        raise BadRequest("'capacity' must be greater than zero",
                         f"received {capacity}")
    if capacity > MAX_CAPACITY:
        raise BadRequest(f"'capacity' must not exceed {MAX_CAPACITY:,}",
                         f"received {capacity}")
    return capacity


def parse_zones(payload: dict) -> list:
    """
    An EMPTY zones list is accepted on purpose. Zones are optional in SafeEvent
    and plenty of events have none yet; rejecting those would break attendance
    prediction for them, which would be a regression. Such a request returns a
    full Stage 1 prediction with zoneAllocations: [].
    """
    if "zones" not in payload:
        raise BadRequest("'zones' is required (send [] if the event has none)")

    raw_zones = payload["zones"]
    if not isinstance(raw_zones, list):
        raise BadRequest("'zones' must be an array",
                         f"received {type(raw_zones).__name__}")

    zones = []
    seen_ids = set()
    for index, raw in enumerate(raw_zones):
        where = f"zones[{index}]"
        if not isinstance(raw, dict):
            raise BadRequest(f"{where} must be an object")

        if "id" not in raw or raw["id"] is None:
            raise BadRequest(f"{where} is missing 'id'")
        try:
            zone_id = int(raw["id"])
        except (TypeError, ValueError):
            raise BadRequest(f"{where}.id must be an integer",
                             f"received {raw['id']!r}") from None
        if zone_id in seen_ids:
            raise BadRequest(f"duplicate zone id {zone_id}")
        seen_ids.add(zone_id)

        if "capacity" not in raw or raw["capacity"] is None:
            raise BadRequest(f"{where} is missing 'capacity'")
        try:
            zone_capacity = int(raw["capacity"])
        except (TypeError, ValueError):
            raise BadRequest(f"{where}.capacity must be a number",
                             f"received {raw['capacity']!r}") from None
        if zone_capacity < 0:
            raise BadRequest(f"{where}.capacity must not be negative",
                             f"received {zone_capacity}")

        # Unknown or missing risk levels degrade to LOW rather than 400 - a
        # malformed risk label should not block an entire event's prediction.
        risk_raw = raw.get("risk_level") or raw.get("riskLevel") or "LOW"
        risk = str(risk_raw).strip().upper()
        if risk not in RISK_WEIGHTS:
            risk = "LOW"

        zones.append({"id": zone_id, "capacity": zone_capacity, "risk_level": risk})

    return zones


# ------------------------------------------------------------------- routes
@app.get("/health")
def health():
    """Reports whether the service is up AND whether the model actually loaded."""
    ok = _model is not None
    body = {
        "status": "UP" if ok else "DEGRADED",
        "modelLoaded": ok,
        "modelPath": MODEL_PATH,
        "featureOrder": _feature_order,
    }
    if _model_error:
        body["error"] = _model_error
    return jsonify(body), (200 if ok else 503)


@app.post("/predict")
def predict():
    if _model is None:
        return jsonify({"error": "AI model is not available",
                        "detail": _model_error or "model.pkl not loaded"}), 503

    payload = request.get_json(silent=True)
    if payload is None:
        return jsonify({"error": "Request body must be valid JSON",
                        "detail": "missing or unparseable application/json body"}), 400
    if not isinstance(payload, dict):
        return jsonify({"error": "Request body must be a JSON object"}), 400

    try:
        capacity = parse_capacity(payload)
        zones = parse_zones(payload)
    except BadRequest as exc:
        return jsonify({"error": exc.message, "detail": exc.detail}), 400

    # ------------------------------------------------------------- Stage 1
    features = simulate_social_metrics(capacity, request_seed(capacity, zones))
    attendance, confidence = predict_attendance(capacity, features)

    # round(), not ceil() - these are percentages of a predicted figure, not a
    # "one per N heads" span rule, so rounding to nearest is the honest form.
    # The max(1, ...) floor stops a tiny event from being told it needs nobody.
    staff_required = max(1, round(attendance * STAFF_RATIO)) if attendance > 0 else 0
    volunteers_required = max(1, round(attendance * VOLUNTEER_RATIO)) if attendance > 0 else 0

    # Crowd density is measured against the zone capacity that actually exists,
    # because that is the space stewards have to manage. When no zones are
    # defined we fall back to the venue capacity so the figure is still
    # meaningful rather than undefined.
    zone_capacity_total = sum(zone["capacity"] for zone in zones)
    density_base = zone_capacity_total if zone_capacity_total > 0 else capacity
    density_ratio = attendance / density_base

    if density_ratio >= DENSITY_HIGH:
        density_band = "High"
    elif density_ratio >= DENSITY_MEDIUM:
        density_band = "Medium"
    else:
        density_band = "Low"

    # ------------------------------------------------------------- Stage 2
    # Staff carry a per-zone floor: no zone of the venue goes unstaffed.
    # Volunteers stay purely proportional - they are supplementary cover, so a
    # quiet low-risk zone legitimately gets none.
    staff_by_zone = allocate(staff_required, zones, minimum_per_zone=MIN_STAFF_PER_ZONE)
    volunteers_by_zone = allocate(volunteers_required, zones)

    zone_allocations = [
        {
            "zoneId": zone["id"],
            "staff": staff_by_zone[zone["id"]],
            "volunteers": volunteers_by_zone[zone["id"]],
        }
        for zone in zones
    ]

    return jsonify({
        "attendancePredicted": attendance,
        "staffRequired": staff_required,
        "volunteersRequired": volunteers_required,
        # Band string, matching events.crowd_density and the React modal.
        "crowdDensity": density_band,
        # The underlying number, for anyone who wants the raw ratio.
        "crowdDensityRatio": round(density_ratio, 4),
        "confidence": confidence,
        "zoneAllocations": zone_allocations,
        # Diagnostic echo of the SIMULATED hype figures the model was fed.
        # macro-service ignores this; it exists so the numbers are auditable.
        "modelFeatures": features,
    }), 200


@app.errorhandler(404)
def not_found(_):
    return jsonify({"error": "Not found",
                    "detail": "Available endpoints: GET /health, POST /predict"}), 404


@app.errorhandler(405)
def method_not_allowed(_):
    return jsonify({"error": "Method not allowed",
                    "detail": "/predict accepts POST only"}), 405


@app.errorhandler(Exception)
def unhandled(exc):
    app.logger.exception("Unhandled error on %s", request.path)
    return jsonify({"error": "Internal AI service error",
                    "detail": str(exc)}), 500


if __name__ == "__main__":
    if _model_error:
        print(f"WARNING: {_model_error}")
        print("The service will start, but /predict will return 503 until the "
              "model exists.")
    print("SafeEvent AI service listening on http://localhost:5000")
    app.run(host="0.0.0.0", port=5000, debug=False)
