from typing import Literal
from pydantic import BaseModel, Field, field_validator

MetricCode = Literal["SILHOUETTE", "ARI", "MSSC", "HARD_MSSC", "DAVIES_BOULDIN"]

class EvaluationRequest(BaseModel):
    metrics: list[MetricCode] = Field(default_factory=lambda: ["SILHOUETTE", "ARI", "MSSC", "HARD_MSSC", "DAVIES_BOULDIN"], min_length=1)
    target_column: str | None = Field(default=None, max_length=255)
    sample_size: int | None = Field(default=2000, ge=2)
    random_state: int = 42

    @field_validator("metrics")
    @classmethod
    def unique_metrics(cls, value):
        if len(value) != len(set(value)):
            raise ValueError("metrics must not contain duplicates")
        return value

class MetricResult(BaseModel):
    metric_code: str
    value: float | None
    status: str
    evaluated_samples: int | None = None
    warnings: list[str] = Field(default_factory=list)

class EvaluationReport(BaseModel):
    experiment_id: str
    metrics: dict[str, float | None]
    metric_details: list[MetricResult]
    runtime_seconds: float | None = None
    iterations: int | None = None
    n_clusters: int
    evaluated_samples: int
    warnings: list[str] = Field(default_factory=list)
