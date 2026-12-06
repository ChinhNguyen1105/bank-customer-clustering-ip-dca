from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field, field_validator, model_validator

SensitivityMetric = Literal["MSSC", "SILHOUETTE", "DAVIES_BOULDIN"]
AnalysisType = Literal["PARAMETER", "INITIALIZATION"]


class ParameterVariation(BaseModel):
    parameter_name: str = Field(min_length=1, max_length=50)
    values: list[int | float] = Field(min_length=1, max_length=100)

    @field_validator("parameter_name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        return value.strip().lower()


class SensitivityAnalysisCreate(BaseModel):
    name: str | None = Field(default=None, max_length=255)
    dataset_id: str = Field(min_length=1)
    preprocessing_run_id: str | None = None
    analysis_type: AnalysisType
    algorithm: Literal["IP_DCA"] = "IP_DCA"
    base_configuration: dict = Field(default_factory=dict)
    # API-contract form for a single parameter.
    parameter_name: str | None = None
    parameter_values: list[int | float] | None = Field(default=None, min_length=1, max_length=100)
    # Service-contract form supports a Cartesian sweep over several parameters.
    parameters: list[ParameterVariation] = Field(default_factory=list, max_length=10)
    initialization_methods: list[str] = Field(default_factory=list, max_length=5)
    n_runs: int = Field(default=1, ge=1, le=100)
    evaluation_metrics: list[SensitivityMetric] = Field(min_length=1)

    @field_validator("evaluation_metrics")
    @classmethod
    def unique_metrics(cls, value):
        if len(value) != len(set(value)):
            raise ValueError("evaluation_metrics must not contain duplicates")
        return value

    @field_validator("initialization_methods")
    @classmethod
    def normalize_methods(cls, value):
        normalized = [item.strip().upper() for item in value]
        if len(normalized) != len(set(normalized)):
            raise ValueError("initialization_methods must not contain duplicates")
        unsupported = set(normalized) - {"KMEANS_PLUS_PLUS", "VNS"}
        if unsupported:
            raise ValueError(f"Unsupported initialization methods: {sorted(unsupported)}")
        return normalized

    @model_validator(mode="after")
    def validate_design(self):
        if self.analysis_type == "PARAMETER":
            variations = list(self.parameters)
            if self.parameter_name or self.parameter_values is not None:
                if not self.parameter_name or not self.parameter_values:
                    raise ValueError("parameter_name and parameter_values must be supplied together")
                variations.append(ParameterVariation(parameter_name=self.parameter_name, values=self.parameter_values))
            if not variations:
                raise ValueError("PARAMETER analysis requires parameter_name/parameter_values or parameters")
            names = [item.parameter_name for item in variations]
            if len(names) != len(set(names)):
                raise ValueError("Each parameter may be varied only once")
            if self.initialization_methods:
                raise ValueError("initialization_methods are only valid for INITIALIZATION analysis")
            self.parameters = variations
        else:
            if not self.initialization_methods:
                raise ValueError("INITIALIZATION analysis requires initialization_methods")
            if self.parameters or self.parameter_name or self.parameter_values is not None:
                raise ValueError("INITIALIZATION analysis cannot include parameter variations")
        return self
