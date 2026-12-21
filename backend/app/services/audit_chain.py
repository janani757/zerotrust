import hashlib
import json
from datetime import datetime

from backend.app.models.emergency import AuditChainEntry
from backend.app.models.security import SecurityAudit


GENESIS_HASH = "0" * 64


def canonical_json(data):
    return json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def calculate_hash(previous_hash, payload_json):
    raw = previous_hash + "|" + payload_json
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def append_chain_entry(
    db, actor_user_id, event_type, resource, payload,
    source_event_id=None, created_at=None
):
    if source_event_id is not None:
        existing = db.query(AuditChainEntry).filter(
            AuditChainEntry.source_event_id == source_event_id
        ).first()
        if existing:
            return existing

    latest = db.query(AuditChainEntry).order_by(
        AuditChainEntry.id.desc()
    ).first()

    previous_hash = latest.entry_hash if latest else GENESIS_HASH
    payload_json = canonical_json(payload)
    entry_hash = calculate_hash(previous_hash, payload_json)

    entry = AuditChainEntry(
        source_event_id=source_event_id,
        actor_user_id=actor_user_id,
        event_type=event_type,
        resource=resource,
        payload_json=payload_json,
        previous_hash=previous_hash,
        entry_hash=entry_hash,
        created_at=created_at or datetime.utcnow()
    )
    db.add(entry)
    db.flush()
    return entry


def audit_payload(event):
    return {
        "source_event_id": event.id,
        "user_id": event.user_id,
        "action": event.action,
        "resource": event.resource,
        "decision": event.decision,
        "trust_score": event.trust_score,
        "reason": event.reason,
        "ip_address": event.ip_address,
        "device_id": event.device_id,
        "created_at": event.created_at.isoformat() if event.created_at else None
    }


def sync_existing_audits(db, limit=10000):
    events = db.query(SecurityAudit).order_by(
        SecurityAudit.id.asc()
    ).limit(limit).all()

    added = 0
    for event in events:
        existing = db.query(AuditChainEntry).filter(
            AuditChainEntry.source_event_id == event.id
        ).first()
        if existing:
            continue

        append_chain_entry(
            db=db,
            actor_user_id=event.user_id,
            event_type=event.action,
            resource=event.resource or "unknown",
            payload=audit_payload(event),
            source_event_id=event.id,
            created_at=event.created_at
        )
        added += 1

    db.commit()
    return {"source_events_checked": len(events), "chain_entries_added": added}


def verify_chain(db):
    entries = db.query(AuditChainEntry).order_by(
        AuditChainEntry.id.asc()
    ).all()

    previous_hash = GENESIS_HASH
    checked = 0

    for entry in entries:
        expected_hash = calculate_hash(previous_hash, entry.payload_json)

        if entry.previous_hash != previous_hash:
            return {
                "valid": False,
                "checked_entries": checked,
                "failed_entry_id": entry.id,
                "reason": "Previous hash mismatch"
            }

        if entry.entry_hash != expected_hash:
            return {
                "valid": False,
                "checked_entries": checked,
                "failed_entry_id": entry.id,
                "reason": "Entry hash mismatch"
            }

        try:
            json.loads(entry.payload_json)
        except Exception:
            return {
                "valid": False,
                "checked_entries": checked,
                "failed_entry_id": entry.id,
                "reason": "Invalid payload JSON"
            }

        previous_hash = entry.entry_hash
        checked += 1

    return {
        "valid": True,
        "checked_entries": checked,
        "last_hash": previous_hash,
        "reason": "All stored chain entries verified"
    }
