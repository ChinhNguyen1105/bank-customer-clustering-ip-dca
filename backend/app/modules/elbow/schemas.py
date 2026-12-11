from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field, model_validator


class ElbowConfiguration(BaseModel):
    k_min: int = Field(ge=2)
    k_max: int = Field(ge=4)
    step: int = Field(default=1, ge=1)
    t: float = Field(default=10.0, gt=0)
    tol: float = Field(default=1e-6, ge=0)
    n_init: int = Field(default=3, ge=1, le=100)
    max_iter: int = Field(default=1000, ge=1, le=100000)
    random_state: int = 42
    vns_init: bool = True
    sample_size: int | None = Field(default=None, ge=3)
    objective_code: str = "SOFT_MSSC"

    @model_validator(mode="after")
    def validate_range(self):
        if self.k_max <= self.k_min:
            raise ValueError("k_max must be greater than k_min")
        if (self.k_max - self.k_min) % self.step != 0:
            raise ValueError("k_max must be reachable from k_min using the configured step")
        if len(range(self.k_min, self.k_max + 1, self.step)) < 3:
            raise ValueError("At least three K values are required to estimate an elbow")
        if self.sample_size is not None and self.sample_size <= self.k_max:
            raise ValueError("sample_size must be greater than k_max")
        if self.objective_code.upper() not in {"SOFT_MSSC", "MSSC"}:
            raise ValueError("Only SOFT_MSSC is supported by the current IP-DCA core")
        self.objective_code = "SOFT_MSSC"
        return self


class ElbowSearchCreate(BaseModel):
    name: str | None = Field(default=None, max_length=255)
    dataset_id: str
    preprocessing_run_id: str | None = None
    configuration: ElbowConfiguration


class SelectKRequest(BaseModel):
    selected_k: int = Field(ge=2)


class ElbowSearchResponse(BaseModel):
    success: bool = True
    data: dict[str, Any]
