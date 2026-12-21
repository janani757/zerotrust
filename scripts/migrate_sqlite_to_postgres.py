from pathlib import Path
from sqlalchemy import MetaData, Table, create_engine, inspect, select, text

from backend.app.db.session import Base, engine

# Register every model before creating PostgreSQL tables.
from backend.app.models.user import User
from backend.app.models.medical import MedicalRecord, DoctorPatientAssignment
from backend.app.models.security import UserMFA, SecurityAudit, TrustedDevice
from backend.app.models.staff_registration import StaffRegistrationRequest
from backend.app.models.threat import ThreatAlert
from backend.app.models.emergency import EmergencyGrant, AuditChainEntry

source_path = Path(__file__).resolve().parents[1] / "healthcare.db"
if not source_path.exists():
    raise SystemExit(f"Source SQLite database not found: {source_path}")

source_engine = create_engine(f"sqlite:///{source_path.as_posix()}")

expected_tables = list(Base.metadata.sorted_tables)
source_names = set(inspect(source_engine).get_table_names())
required_names = {table.name for table in expected_tables}

missing = required_names - source_names
if missing:
    raise SystemExit(f"SQLite is missing tables: {sorted(missing)}")

# Create missing destination tables. Existing tables are not dropped.
Base.metadata.create_all(bind=engine)

# Refuse to merge into a destination that already contains data.
with engine.connect() as conn:
    existing_counts = {
        table.name: conn.execute(
            select(table).limit(1)
        ).first()
        for table in expected_tables
    }

nonempty = [name for name, row in existing_counts.items() if row is not None]
if nonempty:
    raise SystemExit(
        "Migration stopped: destination already contains data in: "
        + ", ".join(nonempty)
        + ". No rows were copied."
    )

source_meta = MetaData()
source_tables = {
    name: Table(name, source_meta, autoload_with=source_engine)
    for name in required_names
}

# Validate every table's columns before copying anything.
for target_table in expected_tables:
    source_columns = set(source_tables[target_table.name].columns.keys())
    target_columns = set(target_table.columns.keys())
    if source_columns != target_columns:
        raise SystemExit(
            f"Column mismatch in {target_table.name}: "
            f"SQLite={sorted(source_columns)}, "
            f"PostgreSQL model={sorted(target_columns)}"
        )

counts = {}

try:
    with source_engine.connect() as src, engine.begin() as dst:
        for target_table in expected_tables:
            source_table = source_tables[target_table.name]
            rows = src.execute(select(source_table)).mappings().all()

            if rows:
                payload = [dict(row) for row in rows]
                for start in range(0, len(payload), 500):
                    dst.execute(
                        target_table.insert(),
                        payload[start:start + 500]
                    )

            counts[target_table.name] = len(rows)

        # Advance PostgreSQL ID sequences after preserving original IDs.
        if engine.dialect.name == "postgresql":
            for target_table in expected_tables:
                if "id" in target_table.columns:
                    table_name = target_table.name
                    dst.execute(
                        text(
                            f"SELECT setval("
                            f"pg_get_serial_sequence('{table_name}', 'id'), "
                            f"COALESCE(MAX(id), 1), MAX(id) IS NOT NULL"
                            f") FROM \"{table_name}\""
                        )
                    )

    print("\nMIGRATION SUCCESS")
    for name, count in counts.items():
        print(f"{name}: {count} rows copied")
    print(f"TOTAL: {sum(counts.values())} rows copied")

except Exception:
    print("\nMIGRATION FAILED. Transaction rolled back.")
    raise

finally:
    source_engine.dispose()
