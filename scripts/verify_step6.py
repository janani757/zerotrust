import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from backend.app.db.session import Base, engine
from backend.app.models import User, UserMFA, SecurityAudit, TrustedDevice
from backend.app.models.medical import MedicalRecord, DoctorPatientAssignment
from backend.app.models.threat import ThreatAlert

Base.metadata.create_all(bind=engine)

required = {
    "medical_records",
    "doctor_patient_assignments",
    "threat_alerts",
    "security_audit"
}
existing = set(Base.metadata.tables.keys())
missing = required - existing

if missing:
    raise RuntimeError(f"Missing required tables: {sorted(missing)}")

print("STEP 6 DATABASE VERIFICATION PASSED")
for table in sorted(required):
    print("[PASS]", table)

from backend.app.services.insider_detection import run_insider_detection
from backend.app.api.threats import router
print("ML ENGINE IMPORT: PASS")
print("THREAT API IMPORT: PASS")
