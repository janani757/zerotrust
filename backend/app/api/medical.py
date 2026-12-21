from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from backend.app.db.dependencies import get_db
from backend.app.api.dependencies import get_current_user
from backend.app.models.user import User
from backend.app.models.medical import MedicalRecord, DoctorPatientAssignment
from backend.app.models.security import SecurityAudit
from backend.app.schemas.medical import (
    MedicalRecordCreate, MedicalRecordUpdate, MedicalRecordResponse,
    AssignmentCreate, AssignmentResponse
)

router = APIRouter(tags=["Medical Records and Assignments"])


def role_of(user):
    value = getattr(user.role, "value", user.role)
    return str(value).lower()


def write_audit(db, user, action, resource, decision, reason, request=None):
    entry = SecurityAudit(
        user_id=user.id,
        action=action,
        resource=resource,
        decision=decision,
        trust_score=100 if decision == "allow" else 0,
        reason=reason,
        ip_address=request.client.host if request and request.client else None,
        device_id=request.headers.get("X-Device-ID") if request else None,
        created_at=datetime.utcnow()
    )
    db.add(entry)
    db.commit()


def is_assigned(db, doctor_id, patient_id):
    return db.query(DoctorPatientAssignment).filter(
        DoctorPatientAssignment.doctor_user_id == doctor_id,
        DoctorPatientAssignment.patient_id == patient_id
    ).first() is not None


def can_access_patient(db, user, patient_id):
    role = role_of(user)

    if role == "admin":
        return True
    if role == "patient":
        return user.id == patient_id
    if role in ("doctor", "nurse"):
        return is_assigned(db, user.id, patient_id)
    return False


def require_patient(db, patient_id):
    patient = db.query(User).filter(User.id == patient_id).first()
    if not patient or role_of(patient) != "patient":
        raise HTTPException(status_code=404, detail="Patient account not found")
    return patient


# ADMIN: create a doctor/nurse-to-patient assignment
@router.post("/api/assignments", response_model=AssignmentResponse)
def create_assignment(
    payload: AssignmentCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if role_of(current_user) != "admin":
        write_audit(db, current_user, "CREATE_ASSIGNMENT", "assignment", "deny",
                    "Only administrators can create assignments", request)
        raise HTTPException(status_code=403, detail="Administrator access required")

    staff = db.query(User).filter(User.id == payload.doctor_user_id).first()
    if not staff or role_of(staff) not in ("doctor", "nurse"):
        raise HTTPException(status_code=400, detail="Select a valid doctor or nurse")

    require_patient(db, payload.patient_id)

    existing = db.query(DoctorPatientAssignment).filter(
        DoctorPatientAssignment.doctor_user_id == payload.doctor_user_id,
        DoctorPatientAssignment.patient_id == payload.patient_id
    ).first()

    if existing:
        raise HTTPException(status_code=409, detail="Assignment already exists")

    assignment = DoctorPatientAssignment(
        doctor_user_id=payload.doctor_user_id,
        patient_id=payload.patient_id,
        assigned_by_id=current_user.id
    )
    db.add(assignment)
    db.commit()
    db.refresh(assignment)

    write_audit(db, current_user, "CREATE_ASSIGNMENT",
                f"patient:{payload.patient_id}", "allow",
                f"Assigned staff user {payload.doctor_user_id}", request)
    return assignment


# ADMIN: view assignments
@router.get("/api/assignments", response_model=list[AssignmentResponse])
def list_assignments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if role_of(current_user) != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required")
    return db.query(DoctorPatientAssignment).order_by(
        DoctorPatientAssignment.created_at.desc()
    ).all()


# ADMIN: remove an assignment
@router.delete("/api/assignments/{assignment_id}")
def delete_assignment(
    assignment_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if role_of(current_user) != "admin":
        write_audit(db, current_user, "DELETE_ASSIGNMENT", str(assignment_id),
                    "deny", "Only administrators can remove assignments", request)
        raise HTTPException(status_code=403, detail="Administrator access required")

    assignment = db.query(DoctorPatientAssignment).filter(
        DoctorPatientAssignment.id == assignment_id
    ).first()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    db.delete(assignment)
    db.commit()
    write_audit(db, current_user, "DELETE_ASSIGNMENT", str(assignment_id),
                "allow", "Assignment removed", request)
    return {"message": "Assignment removed"}


# PATIENT: own records; DOCTOR/NURSE: assigned patients; ADMIN: all records
@router.get("/api/medical-records", response_model=list[MedicalRecordResponse])
def list_medical_records(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    role = role_of(current_user)
    query = db.query(MedicalRecord)

    if role == "patient":
        query = query.filter(MedicalRecord.patient_id == current_user.id)
    elif role in ("doctor", "nurse"):
        assigned_ids = db.query(DoctorPatientAssignment.patient_id).filter(
            DoctorPatientAssignment.doctor_user_id == current_user.id
        )
        query = query.filter(MedicalRecord.patient_id.in_(assigned_ids))
    elif role != "admin":
        write_audit(db, current_user, "LIST_RECORDS", "medical_records",
                    "deny", "Unsupported account role", request)
        raise HTTPException(status_code=403, detail="Access denied")

    write_audit(db, current_user, "LIST_RECORDS", "medical_records",
                "allow", "Medical record list accessed", request)
    return query.order_by(MedicalRecord.created_at.desc()).all()


# DOCTOR/NURSE: create a record for an assigned patient; ADMIN: any patient
@router.post("/api/medical-records", response_model=MedicalRecordResponse)
def create_medical_record(
    payload: MedicalRecordCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    require_patient(db, payload.patient_id)
    role = role_of(current_user)

    if role not in ("admin", "doctor", "nurse") or not can_access_patient(
        db, current_user, payload.patient_id
    ):
        write_audit(db, current_user, "CREATE_RECORD",
                    f"patient:{payload.patient_id}", "deny",
                    "No clinical assignment or permission", request)
        raise HTTPException(status_code=403, detail="Not authorized for this patient")

    record = MedicalRecord(
        patient_id=payload.patient_id,
        created_by_id=current_user.id,
        title=payload.title,
        record_type=payload.record_type,
        diagnosis=payload.diagnosis,
        notes=payload.notes,
        treatment=payload.treatment
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    write_audit(db, current_user, "CREATE_RECORD", f"record:{record.id}",
                "allow", "Medical record created", request)
    return record


# Record-level authorization
@router.get("/api/medical-records/{record_id}", response_model=MedicalRecordResponse)
def get_medical_record(
    record_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    record = db.query(MedicalRecord).filter(MedicalRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Medical record not found")

    if not can_access_patient(db, current_user, record.patient_id):
        write_audit(db, current_user, "READ_RECORD", f"record:{record_id}",
                    "deny", "Patient ownership or clinical assignment check failed", request)
        raise HTTPException(status_code=403, detail="Zero Trust policy denied access")

    write_audit(db, current_user, "READ_RECORD", f"record:{record_id}",
                "allow", "Authorized medical record access", request)
    return record


# DOCTOR/NURSE: update assigned patient's record; ADMIN: any record
@router.patch("/api/medical-records/{record_id}", response_model=MedicalRecordResponse)
def update_medical_record(
    record_id: int,
    payload: MedicalRecordUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    record = db.query(MedicalRecord).filter(MedicalRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Medical record not found")

    role = role_of(current_user)
    if role not in ("admin", "doctor", "nurse") or not can_access_patient(
        db, current_user, record.patient_id
    ):
        write_audit(db, current_user, "UPDATE_RECORD", f"record:{record_id}",
                    "deny", "No clinical assignment or permission", request)
        raise HTTPException(status_code=403, detail="Not authorized to update this record")

    changes = payload.model_dump(exclude_unset=True)
    for field, value in changes.items():
        setattr(record, field, value)

    record.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(record)

    write_audit(db, current_user, "UPDATE_RECORD", f"record:{record_id}",
                "allow", "Medical record updated", request)
    return record
