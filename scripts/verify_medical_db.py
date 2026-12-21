import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from backend.app.db.session import Base, engine
from backend.app.models import User, UserMFA, SecurityAudit, TrustedDevice
from backend.app.models.medical import MedicalRecord, DoctorPatientAssignment

Base.metadata.create_all(bind=engine)

required = {
    "users",
    "user_mfa",
    "security_audit",
    "trusted_devices",
    "medical_records",
    "doctor_patient_assignments",
}
existing = set(Base.metadata.tables.keys())
missing = required - existing

if missing:
    raise RuntimeError(f"Missing database tables: {sorted(missing)}")

print("DATABASE TABLE VERIFICATION PASSED")
for name in sorted(required):
    print("[PASS]", name)
