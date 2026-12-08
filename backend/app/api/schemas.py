from __future__ import annotations

from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class EmployeeInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=2, max_length=160)
    department_id: UUID | None = None
    job_title_id: UUID | None = None

    @field_validator("full_name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        normalized = " ".join(value.split())
        if not normalized:
            raise ValueError("نام کارمند الزامی است")
        return normalized


class FeatureAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid")

    feature_id: UUID
    intent: Literal["used", "needed"]


class PurposeAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid")

    purpose_id: UUID
    # Accept legacy backups/clients; ordinary interview saves use a single list.
    intent: Literal["used", "needed"] = "used"


class ServiceAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid")

    service_id: UUID
    usage_type: (
        Literal[
            "work_only",
            "mostly_work",
            "equal_work_personal",
            "mostly_personal",
            "personal_only",
            "not_using",
        ]
        | None
    ) = None
    future_need_status: Literal["needed", "not_needed", "unknown"] | None = None
    current_feature_status: Literal["specific", "general", "unknown", "not_applicable"] | None = (
        None
    )
    future_feature_status: Literal["specific", "general", "unknown", "not_applicable"] | None = None
    current_plan_status: Literal["selected_plan", "not_used", "unknown", "other"] | None = None
    current_plan_id: UUID | None = None
    current_plan_other: str | None = Field(default=None, max_length=120)
    current_plan_payer: Literal["employee", "company", "other_org", "unknown"] | None = None
    company_funding_request: Literal["requested", "not_requested", "unknown"] | None = None
    requested_plan_status: (
        Literal["selected_plan", "free_sufficient", "not_needed", "unknown", "other"] | None
    ) = None
    requested_plan_id: UUID | None = None
    requested_plan_other: str | None = Field(default=None, max_length=120)
    features: list[FeatureAnswer] = Field(default_factory=list, max_length=100)
    purposes: list[PurposeAnswer] = Field(default_factory=list, max_length=100)

    @field_validator("purposes")
    @classmethod
    def unify_purposes(cls, values: list[PurposeAnswer]) -> list[PurposeAnswer]:
        return list(
            {
                value.purpose_id: value.model_copy(update={"intent": "used"}) for value in values
            }.values()
        )


class InterviewSave(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expected_version: int = Field(ge=1)
    employee: EmployeeInput
    confirmed_no_ai_need: bool = False
    status: Literal["draft", "completed"] = "draft"
    services: list[ServiceAnswer] = Field(default_factory=list, max_length=100)


class ApplicationSettingsInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    application_name: str = Field(min_length=2, max_length=120)
    organization_name: str = Field(default="", max_length=120)
    description: str = Field(default="", max_length=500)
