from datetime import datetime, timezone, timedelta

DEMO_USER = {
    "id": 0,
    "full_name": "TrustCare Recruiter Demo",
    "email": "demo@trustcare.local",
    "role": "demo",
    "is_active": True,
    "is_demo": True,
}

DEMO_RECORDS = [
    {
        "id": "D-101",
        "patient": "Patient Sample A",
        "title": "General Consultation",
        "record_type": "Consultation",
        "diagnosis": "Seasonal respiratory infection",
        "notes": "Synthetic demonstration record.",
        "treatment": "Supportive care",
        "created_at": "2026-12-20T10:00:00Z",
    },
    {
        "id": "D-102",
        "patient": "Patient Sample B",
        "title": "Routine Blood Panel",
        "record_type": "Lab Report",
        "diagnosis": "Within demo reference range",
        "notes": "Fictional laboratory information.",
        "treatment": "Routine follow-up",
        "created_at": "2026-12-19T10:00:00Z",
    },
]

DEMO_ASSIGNMENTS = [
    {"id": "AS-01", "doctor": "Dr. Maya Raman", "patient": "Patient Sample A"},
    {"id": "AS-02", "doctor": "Nurse Arun", "patient": "Patient Sample B"},
]

DEMO_ALERTS = [
    {
        "id": "TH-01",
        "user": "Demo Nurse",
        "risk_score": 82,
        "severity": "HIGH",
        "explanation": "Simulated unusual access frequency",
    },
    {
        "id": "TH-02",
        "user": "Demo Doctor",
        "risk_score": 34,
        "severity": "LOW",
        "explanation": "Simulated new device context",
    },
]

DEMO_AUDIT = [
    {
        "id": "AU-101",
        "event": "LOGIN_SUCCESS",
        "actor": "Recruiter Demo",
        "result": "ALLOW",
        "hash": "demo-a91c72fd",
    },
    {
        "id": "AU-102",
        "event": "DEVICE_CHECK",
        "actor": "Nurse Arun",
        "result": "ALLOW",
        "hash": "demo-b20819ac",
    },
]

def demo_emergency():
    return {
        "status": "SIMULATED",
        "grant_duration_minutes": 15,
        "patient": "Patient Sample A",
        "real_access_granted": False,
    }

def demo_security():
    return {
        "device_status": "TRUSTED_DEMO",
        "trust_score": 91,
        "policy": "ZERO_TRUST_SIMULATION",
    }
