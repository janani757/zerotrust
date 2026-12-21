import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from backend.app.db.session import Base, engine
from backend.app.models import User, UserMFA, SecurityAudit, TrustedDevice
from backend.app.models.medical import MedicalRecord, DoctorPatientAssignment
from backend.app.models.threat import ThreatAlert
from backend.app.models.emergency import EmergencyGrant, AuditChainEntry

Base.metadata.create_all(bind=engine)

required = {
    "users", "security_audit", "medical_records",
    "doctor_patient_assignments", "threat_alerts",
    "emergency_grants", "audit_chain_entries"
}
missing = required - set(Base.metadata.tables.keys())
if missing:
    raise RuntimeError(f"Missing tables: {sorted(missing)}")

from backend.app.services.audit_chain import calculate_hash, verify_chain
from backend.app.api.emergency import router

assert len(calculate_hash("0" * 64, '{"test":true}')) == 64

print("STEP 7 DATABASE VERIFICATION PASSED")
for name in sorted(required):
    print("[PASS]", name)
print("SHA-256 ENGINE IMPORT: PASS")
print("EMERGENCY API IMPORT: PASS")
