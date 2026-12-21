from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.db.dependencies import get_db
from backend.app.models.user import User, UserRole
from backend.app.models.staff_registration import StaffRegistrationRequest
from backend.app.schemas.auth import AdminCreateUser, UserResponse
from backend.app.core.security import hash_password
from backend.app.api.dependencies import require_roles

router = APIRouter(prefix="/api/admin/users", tags=["Admin User Management"])

@router.post("", response_model=UserResponse, status_code=201)
def create_user(
    data: AdminCreateUser,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN))
):
    email = str(data.email).lower()

    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="Email already registered")

    try:
        role = UserRole(data.role.lower())
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="Role must be admin, doctor, nurse, or patient"
        )

    user = User(
        full_name=data.full_name,
        email=email,
        password_hash=hash_password(data.password),
        role=role
    )

    db.add(user)
    db.commit()
    db.refresh(user)
    return user

@router.get("", response_model=list[UserResponse])
def list_users(
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN))
):
    return db.query(User).order_by(User.id.desc()).all()


@router.get("/staff-requests")
def list_staff_requests(
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN))
):
    requests = db.query(StaffRegistrationRequest).order_by(
        StaffRegistrationRequest.id.desc()
    ).all()

    return [
        {
            "id": item.id,
            "full_name": item.full_name,
            "email": item.email,
            "role": item.role,
            "status": item.status,
            "created_at": item.created_at.isoformat() if item.created_at else None
        }
        for item in requests
    ]


@router.post("/staff-requests/{request_id}/approve")
def approve_staff_request(
    request_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN))
):
    request = db.query(StaffRegistrationRequest).filter(
        StaffRegistrationRequest.id == request_id
    ).first()

    if not request:
        raise HTTPException(status_code=404, detail="Registration request not found")

    if request.status != "pending":
        raise HTTPException(status_code=409, detail="This request has already been reviewed")

    if request.role not in ("doctor", "nurse"):
        raise HTTPException(status_code=400, detail="Invalid staff role")

    if db.query(User).filter(User.email == request.email).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists")

    if not request.password_hash:
        raise HTTPException(status_code=400, detail="Registration credentials are unavailable")

    new_user = User(
        full_name=request.full_name,
        email=request.email,
        password_hash=request.password_hash,
        role=UserRole(request.role),
        is_active=True
    )

    db.add(new_user)
    request.password_hash = None
    request.status = "approved"
    request.reviewed_at = datetime.now(timezone.utc)
    request.reviewed_by = admin.id

    db.commit()

    return {"message": f"{request.role.title()} account approved successfully"}


@router.post("/staff-requests/{request_id}/reject")
def reject_staff_request(
    request_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN))
):
    request = db.query(StaffRegistrationRequest).filter(
        StaffRegistrationRequest.id == request_id
    ).first()

    if not request:
        raise HTTPException(status_code=404, detail="Registration request not found")

    if request.status != "pending":
        raise HTTPException(status_code=409, detail="This request has already been reviewed")

    request.status = "rejected"
    request.password_hash = None
    request.reviewed_at = datetime.now(timezone.utc)
    request.reviewed_by = admin.id

    db.commit()

    return {"message": "Staff registration request rejected"}
