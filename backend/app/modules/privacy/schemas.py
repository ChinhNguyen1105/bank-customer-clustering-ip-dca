from pydantic import BaseModel, Field
from typing import Literal

class PrivacyValidationRequest(BaseModel):
    features: list[str] = Field(min_length=1)
    rules: dict = Field(default_factory=lambda: {"check_direct_identifiers": True, "check_sensitive_attributes": True})

class AnonymizeRequest(BaseModel):
    columns: list[str] = Field(min_length=1)
    method: Literal["MASK", "HASH", "DROP"] = "MASK"
    options: dict = Field(default_factory=dict)

class RetentionPolicyRequest(BaseModel):
    retention_days: int = Field(gt=0)
    auto_delete: bool = False
    anonymize_on_export: bool = True
