from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Float
from backend.app.db.session import Base


class EmergencyGrant(Base):
    __tablename__ = "emergency_grants"

    id = Column(Integer, primary_key=True, index=True)
    requester_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    patient_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    reason = Column(String(200), nullable=False)
    justification = Column(Text, nullable=False)
    status = Column(String(20), default="active", nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    revoked_at = Column(DateTime, nullable=True)


class AuditChainEntry(Base):
    __tablename__ = "audit_chain_entries"

    id = Column(Integer, primary_key=True, index=True)
    source_event_id = Column(Integer, unique=True, nullable=True, index=True)
    actor_user_id = Column(Integer, nullable=False, index=True)
    event_type = Column(String(100), nullable=False)
    resource = Column(String(300), nullable=False)
    payload_json = Column(Text, nullable=False)
    previous_hash = Column(String(64), nullable=False)
    entry_hash = Column(String(64), nullable=False, unique=True, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
