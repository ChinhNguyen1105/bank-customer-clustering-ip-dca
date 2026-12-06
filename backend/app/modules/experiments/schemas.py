from typing import Any
from pydantic import BaseModel, Field, field_validator, model_validator

class ExperimentCreate(BaseModel):
    dataset_id: str
    preprocessing_run_id: str|None = None
    name: str|None = Field(default=None, max_length=255)
    description: str|None = None
    algorithm_code: str = "IP_DCA"
    n_clusters: int = Field(ge=2)
    parameters: dict[str, Any] = Field(default_factory=dict)
    random_state: int = 42

    @field_validator("algorithm_code")
    @classmethod
    def supported_algorithm(cls, value):
        value=value.strip().upper()
        if value != "IP_DCA": raise ValueError("Only IP_DCA is currently implemented.")
        return value

    @model_validator(mode="after")
    def validate_parameters(self):
        allowed={"t","max_iter","tol","n_init","vns_init"}
        unknown=set(self.parameters)-allowed
        if unknown: raise ValueError(f"Unsupported IP-DCA parameters: {sorted(unknown)}")
        p=self.parameters
        if p.get("t",10) <= 0: raise ValueError("t must be greater than 0")
        if p.get("max_iter",1000) < 1: raise ValueError("max_iter must be >= 1")
        if p.get("tol",1e-6) <= 0: raise ValueError("tol must be greater than 0")
        if p.get("n_init",10) < 1: raise ValueError("n_init must be >= 1")
        if not isinstance(p.get("vns_init",True), bool): raise ValueError("vns_init must be boolean")
        return self

class ExperimentUpdate(BaseModel):
    name: str|None = Field(default=None, max_length=255)
    description: str|None = None

class ExperimentCompareRequest(BaseModel):
    experiment_ids: list[str] = Field(min_length=2, max_length=20)
    metrics: list[str] = Field(default_factory=lambda: ["SILHOUETTE", "DAVIES_BOULDIN", "MSSC", "RUNTIME"])

class ExperimentExportRequest(BaseModel):
    format: str = Field(pattern=r"^(CSV|JSON)$")
    include: list[str] = Field(default_factory=lambda: ["CLUSTER_LABELS", "CLUSTER_CENTERS", "METRICS", "CONFIGURATION"])

    @field_validator("format", mode="before")
    @classmethod
    def normalize_format(cls, value): return str(value).upper()
