from datetime import datetime
from backend.app.models.user import UserRole

def evaluate_trust(user, device_trusted=False, hour=None, suspicious_agent=False):
    if hour is None:
        hour = datetime.now().hour

    score = 100
    reasons = []

    if not user.is_active:
        return {
            "score": 0,
            "decision": "deny",
            "reasons": ["Account is inactive"]
        }

    if not device_trusted:
        score -= 15
        reasons.append("Device is not registered as trusted")

    if hour < 5 or hour >= 23:
        score -= 10
        reasons.append("Access outside normal operating hours")

    if suspicious_agent:
        score -= 25
        reasons.append("Suspicious or automated client signature")

    score = max(0, min(100, score))

    if score < 70:
        decision = "deny"
    elif score < 90:
        decision = "step_up"
    else:
        decision = "allow"

    if not reasons:
        reasons.append("No configured risk indicators detected")

    return {
        "score": score,
        "decision": decision,
        "reasons": reasons
    }

def authorize_resource(user, action, resource_owner_id=None):
    role = user.role

    if action not in ("read", "write", "delete"):
        return False, "Unsupported action"

    if role == UserRole.ADMIN:
        return True, "Administrator permission"

    if role == UserRole.PATIENT:
        if resource_owner_id is None or user.id != resource_owner_id:
            return False, "Patients can only access their own resources"
        if action != "read":
            return False, "Patient cannot modify protected clinical records"
        return True, "Patient ownership verified"

    if role in (UserRole.DOCTOR, UserRole.NURSE):
        return False, "Clinical assignment verification is required"

    return False, "Role is not authorized"
