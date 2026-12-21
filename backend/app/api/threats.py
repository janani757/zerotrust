from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.app.db.dependencies import get_db
from backend.app.api.dependencies import get_current_user
from backend.app.models.user import User
from backend.app.models.security import SecurityAudit
from backend.app.models.threat import ThreatAlert
from backend.app.services.insider_detection import run_insider_detection

router = APIRouter(prefix="/api/security/threats", tags=["AI Insider Threat Detection"])


def role_of(user):
    value = getattr(user.role, "value", user.role)
    return str(value).lower()


def require_admin(user):
    if role_of(user) != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required")


@router.post("/scan")
def scan_for_threats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    require_admin(current_user)
    return run_insider_detection(db)


@router.get("/alerts")
def list_threat_alerts(
    severity: str = None,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    require_admin(current_user)

    limit = max(1, min(limit, 500))
    query = db.query(ThreatAlert)

    if severity:
        allowed = {"LOW", "MEDIUM", "HIGH", "CRITICAL"}
        severity = severity.upper()
        if severity not in allowed:
            raise HTTPException(status_code=400, detail="Invalid severity")
        query = query.filter(ThreatAlert.severity == severity)

    alerts = query.order_by(
        ThreatAlert.detected_at.desc()
    ).limit(limit).all()

    return [
        {
            "id": alert.id,
            "audit_event_id": alert.audit_event_id,
            "user_id": alert.user_id,
            "risk_score": alert.risk_score,
            "severity": alert.severity,
            "explanation": alert.explanation,
            "detected_at": alert.detected_at
        }
        for alert in alerts
    ]


@router.get("/summary")
def threat_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    require_admin(current_user)

    total = db.query(ThreatAlert).count()
    critical = db.query(ThreatAlert).filter(
        ThreatAlert.severity == "CRITICAL"
    ).count()
    high = db.query(ThreatAlert).filter(
        ThreatAlert.severity == "HIGH"
    ).count()
    medium = db.query(ThreatAlert).filter(
        ThreatAlert.severity == "MEDIUM"
    ).count()

    audit_count = db.query(SecurityAudit).count()

    return {
        "total_alerts": total,
        "critical": critical,
        "high": high,
        "medium": medium,
        "audit_events_available": audit_count
    }


@router.get("/user/{user_id}")
def user_risk_profile(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    require_admin(current_user)

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    event_count = db.query(SecurityAudit).filter(
        SecurityAudit.user_id == user_id
    ).count()

    denied_count = db.query(SecurityAudit).filter(
        SecurityAudit.user_id == user_id,
        SecurityAudit.decision == "deny"
    ).count()

    alert_count = db.query(ThreatAlert).filter(
        ThreatAlert.user_id == user_id
    ).count()

    latest_alert = db.query(ThreatAlert).filter(
        ThreatAlert.user_id == user_id
    ).order_by(ThreatAlert.detected_at.desc()).first()

    return {
        "user_id": user_id,
        "role": str(getattr(user.role, "value", user.role)),
        "audit_events": event_count,
        "denied_events": denied_count,
        "denied_ratio": round(denied_count / event_count, 3) if event_count else 0,
        "threat_alerts": alert_count,
        "latest_risk_score": latest_alert.risk_score if latest_alert else None,
        "latest_severity": latest_alert.severity if latest_alert else None
    }
