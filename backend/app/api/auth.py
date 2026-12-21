import os
import hmac

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.db.dependencies import get_db
from backend.app.models.user import User, UserRole
from backend.app.models.staff_registration import StaffRegistrationRequest
from backend.app.schemas.auth import (
    RegisterRequest, LoginRequest, TokenResponse, UserResponse,
    AdminSetupRequest, AdminRecoveryRequest, StaffRegisterRequest
)
from backend.app.core.security import hash_password, verify_password, create_access_token
from backend.app.api.dependencies import get_current_user

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.get("/setup-status")
def setup_status(db: Session = Depends(get_db)):
    configured_key = os.getenv("TRUSTCARE_ADMIN_SETUP_KEY", "")
    admin_exists = db.query(User).filter(User.role == UserRole.ADMIN).first() is not None
    return {
        "setup_available": bool(configured_key) and not admin_exists
    }


@router.post("/setup-admin", response_model=TokenResponse, status_code=201)
def setup_admin(data: AdminSetupRequest, db: Session = Depends(get_db)):
    configured_key = os.getenv("TRUSTCARE_ADMIN_SETUP_KEY", "")

    if not configured_key:
        raise HTTPException(status_code=503, detail="Initial administrator setup is not configured")

    if not hmac.compare_digest(data.setup_key, configured_key):
        raise HTTPException(status_code=403, detail="Invalid administrator setup key")

    admin_exists = db.query(User).filter(User.role == UserRole.ADMIN).first()
    if admin_exists:
        raise HTTPException(status_code=403, detail="Administrator setup has already been completed")

    email = str(data.email).lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="Email already registered")

    user = User(
        full_name=data.full_name,
        email=email,
        password_hash=hash_password(data.password),
        role=UserRole.ADMIN
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return {
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
        "user": user
    }


@router.post("/recover-admin", response_model=TokenResponse, status_code=201)
def recover_admin(data: AdminRecoveryRequest, db: Session = Depends(get_db)):
    configured_key = os.getenv("TRUSTCARE_ADMIN_RECOVERY_KEY", "")

    if not configured_key:
        raise HTTPException(
            status_code=503,
            detail="Administrator recovery is not configured on the server"
        )

    if not hmac.compare_digest(data.recovery_key, configured_key):
        raise HTTPException(status_code=403, detail="Invalid administrator recovery key")

    email = str(data.email).lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="Email already registered")

    user = User(
        full_name=data.full_name,
        email=email,
        password_hash=hash_password(data.password),
        role=UserRole.ADMIN,
        is_active=True
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return {
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
        "user": user
    }


@router.post("/register", response_model=UserResponse, status_code=201)
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    email = str(data.email).lower()

    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="Email already registered")

    user = User(
        full_name=data.full_name,
        email=email,
        password_hash=hash_password(data.password),
        role=UserRole.PATIENT
    )

    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    email = str(data.email).lower()
    user = db.query(User).filter(User.email == email).first()

    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password"
        )

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account disabled")

    return {
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
        "user": user
    }


@router.get("/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user)):
    return user


@router.post("/logout")
def logout(user: User = Depends(get_current_user)):
    return {
        "message": "Logout acknowledged. Clear the access token on the client.",
        "user_id": user.id
    }


@router.post("/register-staff", status_code=201)
def register_staff(data: StaffRegisterRequest, db: Session = Depends(get_db)):
    email = str(data.email).lower()

    existing_user = db.query(User).filter(User.email == email).first()
    if existing_user:
        raise HTTPException(status_code=409, detail="Email already registered")

    existing_request = db.query(StaffRegistrationRequest).filter(
        StaffRegistrationRequest.email == email,
        StaffRegistrationRequest.status == "pending"
    ).first()

    if existing_request:
        raise HTTPException(status_code=409, detail="A registration request is already pending for this email")

    request = StaffRegistrationRequest(
        full_name=data.full_name,
        email=email,
        password_hash=hash_password(data.password),
        role=data.role,
        status="pending"
    )

    db.add(request)
    db.commit()
    db.refresh(request)

    return {
        "message": "Registration request submitted. Please wait for administrator approval.",
        "request_id": request.id,
        "status": request.status
    }
