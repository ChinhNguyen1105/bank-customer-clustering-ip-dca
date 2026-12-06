from typing import Literal
from pydantic import BaseModel, Field, field_validator


AggregationMethod = Literal["MEAN", "MEDIAN", "MIN", "MAX", "STD"]


class ClusterAnalysisRequest(BaseModel):
    features: list[str] | None = Field(default=None, min_length=1)
    aggregation_methods: list[AggregationMethod] = Field(
        default_factory=lambda: ["MEAN", "MEDIAN", "MIN", "MAX", "STD"],
    )

    @field_validator("features")
    @classmethod
    def validate_features(cls, value):
        if value is not None:
            cleaned = [item.strip() for item in value]
            if any(not item for item in cleaned):
                raise ValueError("Feature names must not be empty.")
            if len(cleaned) != len(set(cleaned)):
                raise ValueError("Feature names must be unique.")
            return cleaned
        return value

    @field_validator("aggregation_methods")
    @classmethod
    def validate_aggregation_methods(cls, value):
        if not value:
            raise ValueError("At least one aggregation method is required.")
        if len(value) != len(set(value)):
            raise ValueError("Aggregation methods must not contain duplicates.")
        return value


class ClusterAnalysisExportRequest(BaseModel):
    format: Literal["json", "csv"] = "json"
