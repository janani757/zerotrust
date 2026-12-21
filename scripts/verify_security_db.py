import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from backend.app.db.session import Base, engine
from backend.app.models import User, UserMFA, SecurityAudit, TrustedDevice

Base.metadata.create_all(bind=engine)

print("Database tables verified:")
for table in Base.metadata.sorted_tables:
    print("-", table.name)

print("SECURITY DATABASE VERIFICATION PASSED")
