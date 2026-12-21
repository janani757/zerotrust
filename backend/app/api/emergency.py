from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.app.db.dependencies import get_db
from backend.app.api.dependencies import get_current_user
from backend.app.models.user import User
from backend.app.models.medical import MedicalRecord
from backend.app.models.security import SecurityAudit
from backend.app.models.emergency import EmergencyGrant, AuditChainEntry
from backend.app.services.audit_chain import (
    append_chain_entry, sync_existing_audits, verify_chain, audit_payload
)

router = APIRouter(prefix="/api/security", tags=["Emergency and Tamper-Evident Audit"])


def role_of(user):
    value = getattr(user.role, "value", user.role)
    return str(value).lower()


def require_admin(user):
    if role_of(user) != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required")


def log_event(db, user, action, resource, decision, reason, request):
    event = SecurityAudit(
        user_id=user.id,
        action=action,
        resource=resource,
        decision=decision,
        trust_score=100 if decision == "allow" else 0,
        reason=reason,
        ip_address=request.client.host if request.client else None,
        device_id=request.headers.get("X-Device-ID"),
        created_at=datetime.utcnow()
    )
    db.add(event)
    db.flush()

    append_chain_entry(
        db=db,
        actor_user_id=user.id,
        event_type=action,
        resource=resource,
        payload=audit_payload(event),
        source_event_id=event.id,
        created_at=event.created_at
    )
    db.commit()
    return event


class BreakGlassRequest(BaseModel):
    patient_id: int
    reason: str = Field(min_length=3, max_length=200)
    justification: str = Field(min_length=15, max_length=2000)


class RevokeRequest(BaseModel):
    reason: str = Field(min_length=3, max_length=200)


@router.post("/break-glass/request")
def request_emergency_access(
    payload: BreakGlassRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if role_of(current_user) not in ("doctor", "nurse"):
        raise HTTPException(
            status_code=403,
            detail="Only doctor or nurse accounts can request emergency clinical access"
        )

    patient = db.query(User).filter(User.id == payload.patient_id).first()
    if not patient or role_of(patient) != "patient":
        raise HTTPException(status_code=404, detail="Patient account not found")

    now = datetime.utcnow()
    grant = EmergencyGrant(
        requester_id=current_user.id,
        patient_id=payload.patient_id,
        reason=payload.reason,
        justification=payload.justification,
        status="active",
        created_at=now,
        expires_at=now + timedelta(minutes=15)
    )
    db.add(grant)
    db.flush()

    event = SecurityAudit(
        user_id=current_user.id,
        action="BREAK_GLASS_REQUEST",
        resource=f"patient:{payload.patient_id}",
        decision="allow",
        trust_score=100,
        reason=f"Emergency justification: {payload.reason}",
        ip_address=request.client.host if request.client else None,
        device_id=request.headers.get("X-Device-ID"),
        created_at=now
    )
    db.add(event)
    db.flush()

    append_chain_entry(
        db, current_user.id, "BREAK_GLASS_REQUEST",
        f"patient:{payload.patient_id}",
        {
            "audit_event_id": event.id,
            "grant_id": grant.id,
            "requester_id": current_user.id,
            "patient_id": payload.patient_id,
            "reason": payload.reason,
            "justification": payload.justification,
            "expires_at": grant.expires_at.isoformat()
        },
        source_event_id=event.id,
        created_at=now
    )
    db.commit()
    db.refresh(grant)

    return {
        "message": "Emergency access grant created. Retrospective review is required.",
        "grant_id": grant.id,
        "patient_id": grant.patient_id,
        "status": grant.status,
        "expires_at": grant.expires_at,
        "duration_minutes": 15
    }


@router.get("/break-glass/{grant_id}/records")
def access_emergency_records(
    grant_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    grant = db.query(EmergencyGrant).filter(
        EmergencyGrant.id == grant_id
    ).first()

    if not grant:
        raise HTTPException(status_code=404, detail="Emergency grant not found")

    if grant.requester_id != current_user.id:
        raise HTTPException(status_code=403, detail="This grant belongs to another user")

    now = datetime.utcnow()
    if grant.status != "active" or now >= grant.expires_at:
        if grant.status == "active":
            grant.status = "expired"
            db.commit()
        raise HTTPException(status_code=403, detail="Emergency grant expired or revoked")

    records = db.query(MedicalRecord).filter(
        MedicalRecord.patient_id == grant.patient_id
    ).order_by(MedicalRecord.created_at.desc()).all()

    log_event(
        db, current_user, "BREAK_GLASS_RECORD_ACCESS",
        f"patient:{grant.patient_id}", "allow",
        f"Emergency grant {grant.id} used", request
    )

    return {
        "grant_id": grant.id,
        "patient_id": grant.patient_id,
        "expires_at": grant.expires_at,
        "records": [
            {
                "id": record.id,
                "title": record.title,
                "record_type": record.record_type,
                "diagnosis": record.diagnosis,
                "notes": record.notes,
                "treatment": record.treatment,
                "created_at": record.created_at,
                "updated_at": record.updated_at
            }
            for record in records
        ]
    }


@router.post("/break-glass/{grant_id}/revoke")
def revoke_emergency_access(
    grant_id: int,
    payload: RevokeRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    grant = db.query(EmergencyGrant).filter(
        EmergencyGrant.id == grant_id
    ).first()

    if not grant:
        raise HTTPException(status_code=404, detail="Emergency grant not found")

    if grant.requester_id != current_user.id and role_of(current_user) != "admin":
        raise HTTPException(status_code=403, detail="Not permitted to revoke this grant")

    if grant.status != "active":
        raise HTTPException(status_code=409, detail="Grant is no longer active")

    grant.status = "revoked"
    grant.revoked_at = datetime.utcnow()
    db.flush()

    log_event(
        db, current_user, "BREAK_GLASS_REVOKE",
        f"grant:{grant.id}", "allow", payload.reason, request
    )
    return {"message": "Emergency access revoked", "grant_id": grant.id}


@router.get("/break-glass")
def list_emergency_grants(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    require_admin(current_user)

    grants = db.query(EmergencyGrant).order_by(
        EmergencyGrant.created_at.desc()
    ).limit(200).all()

    now = datetime.utcnow()
    return [
        {
            "id": grant.id,
            "requester_id": grant.requester_id,
            "patient_id": grant.patient_id,
            "reason": grant.reason,
            "justification": grant.justification,
            "status": "expired" if grant.status == "active" and now >= grant.expires_at else grant.status,
            "created_at": grant.created_at,
            "expires_at": grant.expires_at,
            "revoked_at": grant.revoked_at
        }
        for grant in grants
    ]


@router.post("/audit-chain/sync")
def sync_audit_chain(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    require_admin(current_user)
    return sync_existing_audits(db)


@router.get("/audit-chain/verify")
def verify_audit_chain_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    require_admin(current_user)
    return verify_chain(db)


@router.get("/audit-chain")
def get_audit_chain(
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    require_admin(current_user)
    limit = max(1, min(limit, 500))

    entries = db.query(AuditChainEntry).order_by(
        AuditChainEntry.id.desc()
    ).limit(limit).all()

    return [
        {
            "id": item.id,
            "source_event_id": item.source_event_id,
            "actor_user_id": item.actor_user_id,
            "event_type": item.event_type,
            "resource": item.resource,
            "previous_hash": item.previous_hash,
            "entry_hash": item.entry_hash,
            "created_at": item.created_at
        }
        for item in entries
    ]
