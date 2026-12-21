from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class MedicalRecordCreate(BaseModel):
    patient_id: int
    title: str = Field(min_length=2, max_length=200)
    record_type: str = Field(min_length=2, max_length=80)
    diagnosis: Optional[str] = None
    notes: Optional[str] = None
    treatment: Optional[str] = None


class MedicalRecordUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    record_type: Optional[str] = Field(default=None, min_length=2, max_length=80)
    diagnosis: Optional[str] = None
    notes: Optional[str] = None
    treatment: Optional[str] = None


class MedicalRecordResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: int
    created_by_id: int
    title: str
    record_type: str
    diagnosis: Optional[str]
    notes: Optional[str]
    treatment: Optional[str]
    created_at: datetime
    updated_at: datetime


class AssignmentCreate(BaseModel):
    doctor_user_id: int
    patient_id: int


class AssignmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    doctor_user_id: int
    patient_id: int
    assigned_by_id: int
    created_at: datetime
