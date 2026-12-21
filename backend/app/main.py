import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.db.session import Base, engine
from backend.app.models.staff_registration import StaffRegistrationRequest
from backend.app.models import User, UserMFA, SecurityAudit, TrustedDevice
from backend.app.api.auth import router as auth_router
from backend.app.api.users import router as users_router
from backend.app.api.security import router as security_router

from backend.app.models.medical import MedicalRecord, DoctorPatientAssignment

from backend.app.models.threat import ThreatAlert

from backend.app.models.emergency import EmergencyGrant, AuditChainEntry

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Zero Trust Healthcare Security Platform",
    description="AI-driven Zero Trust Access Control for Healthcare",
    version="3.0.0"
)

CORS_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

CORS_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

app.include_router(auth_router)
app.include_router(users_router)
app.include_router(security_router)

@app.get("/")
def root():
    return {
        "message": "Zero Trust Healthcare Security Platform",
        "status": "running",
        "version": "3.0.0"
    }

@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "service": "zero-trust-healthcare-api",
        "version": "3.0.0"
    }


from backend.app.api.medical import router as medical_router
app.include_router(medical_router)


from backend.app.api.threats import router as threats_router
app.include_router(threats_router)


from backend.app.api.emergency import router as emergency_router
app.include_router(emergency_router)

