from pydantic import BaseModel, Field

class MFAVerifyRequest(BaseModel):
    code: str = Field(min_length=6, max_length=6, pattern=r"^[0-9]{6}$")

class TrustEvaluationRequest(BaseModel):
    action: str = Field(min_length=1, max_length=30)
    resource: str = Field(min_length=1, max_length=200)
    resource_owner_id: int | None = None
