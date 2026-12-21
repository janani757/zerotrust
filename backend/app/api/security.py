import re
import pyotp

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from backend.app.db.dependencies import get_db
from backend.app.models.user import User, UserRole
from backend.app.models.security import UserMFA, SecurityAudit, TrustedDevice
from backend.app.api.dependencies import get_current_user, require_roles
from backend.app.schemas.security import MFAVerifyRequest, TrustEvaluationRequest
from backend.app.services.zero_trust import evaluate_trust, authorize_resource

router = APIRouter(prefix="/api/security", tags=["Zero Trust Security"])

def get_client_ip(request: Request):
    return request.client.host if request.client else "unknown"

def save_audit(db, user, action, resource, decision, score, reason, request, device_id=None):
    event = SecurityAudit(
        user_id=user.id if user else None,
        action=action,
        resource=resource,
        decision=decision,
        trust_score=score,
        reason=reason,
        ip_address=get_client_ip(request),
        device_id=device_id
    )
    db.add(event)
    db.commit()

@router.post("/mfa/setup")
def setup_mfa(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if user.role == UserRole.PATIENT:
        pass

    record = db.query(UserMFA).filter(UserMFA.user_id == user.id).first()

    if record and record.enabled:
        raise HTTPException(status_code=409, detail="MFA is already enabled")

    secret = pyotp.random_base32()

    if record:
        record.secret = secret
        record.enabled = False
    else:
        record = UserMFA(user_id=user.id, secret=secret, enabled=False)
        db.add(record)

    db.commit()

    totp = pyotp.TOTP(secret)

    return {
        "message": "Add this secret to an authenticator app and verify the current code.",
        "secret": secret,
        "provisioning_uri": totp.provisioning_uri(
            name=user.email,
            issuer_name="TrustCare Healthcare"
        ),
        "verified": False
    }

@router.post("/mfa/verify")
def verify_mfa(
    data: MFAVerifyRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    record = db.query(UserMFA).filter(UserMFA.user_id == user.id).first()

    if not record:
        raise HTTPException(status_code=404, detail="Start MFA setup first")

    totp = pyotp.TOTP(record.secret)

    if not totp.verify(data.code, valid_window=1):
        raise HTTPException(status_code=401, detail="Invalid MFA code")

    record.enabled = True
    db.commit()

    return {"message": "MFA enabled successfully", "enabled": True}

@router.get("/mfa/status")
def mfa_status(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    record = db.query(UserMFA).filter(UserMFA.user_id == user.id).first()
    return {
        "enabled": bool(record and record.enabled)
    }

@router.post("/devices/register")
def register_device(
    request: Request,
    device_id: str,
    label: str = "My device",
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not re.fullmatch(r"[A-Za-z0-9_-]{16,128}", device_id):
        raise HTTPException(status_code=400, detail="Device ID must be 16-128 safe characters")

    record = db.query(TrustedDevice).filter(
        TrustedDevice.user_id == user.id,
        TrustedDevice.device_id == device_id
    ).first()

    if record:
        record.is_active = True
        record.label = label[:100]
    else:
        db.add(TrustedDevice(
            user_id=user.id,
            device_id=device_id,
            label=label[:100]
        ))

    db.commit()
    return {"message": "Device registered", "device_id": device_id}

@router.post("/evaluate")
def evaluate_access(
    data: TrustEvaluationRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    device_id = request.headers.get("X-Device-ID", "")
    if device_id and not re.fullmatch(r"[A-Za-z0-9_-]{16,128}", device_id):
        device_id = ""

    trusted = False

    if device_id:
        trusted = db.query(TrustedDevice).filter(
            TrustedDevice.user_id == user.id,
            TrustedDevice.device_id == device_id,
            TrustedDevice.is_active == True
        ).first() is not None

    agent = request.headers.get("User-Agent", "")
    suspicious_agent = not agent or len(agent) > 500

    risk = evaluate_trust(
        user,
        device_trusted=trusted,
        suspicious_agent=suspicious_agent
    )

    authorized, authorization_reason = authorize_resource(
        user,
        data.action,
        data.resource_owner_id
    )

    decision = risk["decision"]

    if not authorized:
        decision = "deny"

    reason = "; ".join(risk["reasons"] + [authorization_reason])

    save_audit(
        db, user, data.action, data.resource,
        decision, risk["score"], reason, request, device_id
    )

    return {
        "trust_score": risk["score"],
        "decision": decision,
        "authorized_by_role_policy": authorized,
        "device_trusted": trusted,
        "reasons": risk["reasons"],
        "authorization_reason": authorization_reason
    }

@router.get("/audit")
def get_audit_logs(
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN))
):
    logs = db.query(SecurityAudit).order_by(
        SecurityAudit.created_at.desc()
    ).limit(200).all()

    return [
        {
            "id": log.id,
            "user_id": log.user_id,
            "action": log.action,
            "resource": log.resource,
            "decision": log.decision,
            "trust_score": log.trust_score,
            "reason": log.reason,
            "ip_address": log.ip_address,
            "created_at": log.created_at.isoformat() if log.created_at else None
        }
        for log in logs
    ]
