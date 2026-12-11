from typing import Literal
from pydantic import BaseModel, Field, field_validator, model_validator

ComparisonMetric = Literal["SILHOUETTE", "DAVIES_BOULDIN", "MSSC", "ARI"]

class AlgorithmConfiguration(BaseModel):
    algorithm_code: str = Field(min_length=2, max_length=50)
    parameters: dict = Field(default_factory=dict)

class AlgorithmComparisonCreate(BaseModel):
    name: str | None = Field(default=None, max_length=255)
    dataset_id: str
    preprocessing_run_id: str | None = None
    algorithms: list[AlgorithmConfiguration] = Field(min_length=2, max_length=4)
    evaluation_metrics: list[ComparisonMetric] = Field(min_length=1)

    @field_validator("algorithms")
    @classmethod
    def unique_algorithms(cls, value):
        def _norm(code: str) -> str:
            cleaned = code.strip().upper().replace("-", "_")
            return "IP_DCA" if cleaned == "DCA" else cleaned
        codes = [_norm(item.algorithm_code) for item in value]
        if len(codes) != len(set(codes)):
            raise ValueError("Each algorithm may appear only once in a comparison")
        return value

    @field_validator("evaluation_metrics")
    @classmethod
    def unique_metrics(cls, value):
        if len(value) != len(set(value)):
            raise ValueError("evaluation_metrics must not contain duplicates")
        return value

    @model_validator(mode="after")
    def same_cluster_count(self):
        counts = [cfg.parameters.get("n_clusters") for cfg in self.algorithms]
        if any(value is None for value in counts):
            raise ValueError("Each algorithm configuration must include n_clusters")
        if len(set(counts)) != 1:
            raise ValueError("All algorithms must use the same n_clusters for a fair comparison")
        return self
