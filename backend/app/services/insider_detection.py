from datetime import datetime, timedelta
from pathlib import Path
import joblib
import numpy as np
from sklearn.ensemble import IsolationForest

from backend.app.models.security import SecurityAudit
from backend.app.models.threat import ThreatAlert

ROOT = Path(__file__).resolve().parents[3]
MODEL_DIR = ROOT / "ml"
MODEL_DIR.mkdir(parents=True, exist_ok=True)
MODEL_PATH = MODEL_DIR / "insider_isolation_forest.joblib"


def event_features(events):
    """
    Convert audit events into behavioural features.
    Each row represents one recorded access/security event.
    """
    features = []

    for index, event in enumerate(events):
        timestamp = event.created_at or datetime.utcnow()
        hour = timestamp.hour
        weekday = timestamp.weekday()

        previous = [
            item for item in events[:index]
            if item.user_id == event.user_id
            and item.created_at is not None
            and timestamp - timedelta(hours=1) <= item.created_at < timestamp
        ]

        recent_count = len(previous)
        denied_count = sum(
            1 for item in previous
            if str(item.decision).lower() == "deny"
        )
        denied_ratio = denied_count / recent_count if recent_count else 0.0

        resources = {
            item.resource for item in previous if item.resource
        }

        decision_denied = 1 if str(event.decision).lower() == "deny" else 0
        trust = float(event.trust_score or 0)

        features.append([
            hour,
            weekday,
            decision_denied,
            trust,
            recent_count,
            denied_ratio,
            len(resources)
        ])

    return np.asarray(features, dtype=float)


def severity_for(score):
    if score >= 85:
        return "CRITICAL"
    if score >= 70:
        return "HIGH"
    if score >= 45:
        return "MEDIUM"
    return "LOW"


def explanations_for(event, feature):
    reasons = []

    if str(event.decision).lower() == "deny":
        reasons.append("Access request was denied")

    if event.created_at and (
        event.created_at.hour < 5 or event.created_at.hour >= 23
    ):
        reasons.append("Access occurred during unusual hours")

    if feature[4] >= 8:
        reasons.append("High number of recent user events")

    if feature[5] >= 0.5 and feature[4] > 0:
        reasons.append("High recent denied-access ratio")

    if feature[6] >= 8:
        reasons.append("Access to many distinct resources recently")

    if not reasons:
        reasons.append("Machine-learning model detected an unusual activity pattern")

    return "; ".join(reasons)


def run_insider_detection(db, limit=2000):
    events = db.query(SecurityAudit).order_by(
        SecurityAudit.created_at.asc()
    ).limit(limit).all()

    total = len(events)

    if total < 20:
        return {
            "status": "insufficient_data",
            "message": "At least 20 audit events are required for initial model training.",
            "events_analyzed": total,
            "alerts_created": 0
        }

    X = event_features(events)

    if not np.isfinite(X).all():
        return {
            "status": "invalid_data",
            "message": "Audit data contains invalid numerical values.",
            "events_analyzed": total,
            "alerts_created": 0
        }

    model = IsolationForest(
        n_estimators=150,
        contamination=min(0.10, max(0.02, 3 / total)),
        random_state=42
    )
    model.fit(X)

    predictions = model.predict(X)
    anomaly_values = -model.decision_function(X)

    minimum = float(np.min(anomaly_values))
    maximum = float(np.max(anomaly_values))
    span = maximum - minimum

    latest_events = events[-100:]
    start_index = total - len(latest_events)
    created = 0

    for offset, event in enumerate(latest_events):
        index = start_index + offset

        if predictions[index] != -1:
            continue

        anomaly_strength = (
            (anomaly_values[index] - minimum) / span
            if span > 0 else 0.5
        )

        risk_score = round(55 + anomaly_strength * 45, 2)

        existing = db.query(ThreatAlert).filter(
            ThreatAlert.audit_event_id == event.id
        ).first()

        if existing:
            continue

        alert = ThreatAlert(
            audit_event_id=event.id,
            user_id=event.user_id,
            risk_score=risk_score,
            severity=severity_for(risk_score),
            explanation=explanations_for(event, X[index]),
            detected_at=datetime.utcnow()
        )
        db.add(alert)
        created += 1

    db.commit()

    # Persist the trained model and feature order for reproducibility.
    joblib.dump({
        "model": model,
        "feature_names": [
            "hour", "weekday", "denied",
            "trust_score", "recent_events",
            "recent_denied_ratio", "unique_resources"
        ],
        "trained_at": datetime.utcnow().isoformat(),
        "training_events": total
    }, MODEL_PATH)

    return {
        "status": "completed",
        "model": "IsolationForest",
        "events_analyzed": total,
        "alerts_created": created,
        "model_saved": str(MODEL_PATH)
    }
