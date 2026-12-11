from __future__ import annotations

from datetime import datetime, timezone
from itertools import product
from pathlib import Path
import time

import numpy as np
import pandas as pd
from sklearn.metrics import silhouette_score, davies_bouldin_score
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.exceptions import (
    BusinessRuleError, ResourceConflictError, ResourceNotFoundError,
)
from app.algorithms.compare import METRIC_SAMPLE_LIMIT, score_clustering
from app.algorithms.model.dca import ip_dca
from app.modules.datasets.models import Dataset
from app.modules.preprocessing.models import PreprocessingConfig, PreprocessingRun
from app.modules.sensitivity.models import SensitivityAnalysis, SensitivityRun
from app.modules.sensitivity.schemas import SensitivityAnalysisCreate


SUPPORTED_PARAMETERS = {"t", "max_iter", "tol", "n_clusters", "n_init"}
DEFAULT_CONFIGURATION = {
    "n_clusters": 4,
    "t": 10.0,
    "max_iter": 1000,
    "tol": 1e-6,
    "random_state": 42,
    "n_init": 5,
}


class _AnalysisCancelled(Exception):
    pass


class SensitivityAnalysisService:
    def __init__(self, session: Session):
        self.session = session

    @staticmethod
    def public_id(value: int) -> str:
        return f"sa_{value}"

    @staticmethod
    def parse_id(value: str) -> int:
        raw = str(value).removeprefix("sa_")
        if not raw.isdigit() or int(raw) < 1:
            raise ResourceNotFoundError("Sensitivity analysis", value)
        return int(raw)

    @staticmethod
    def _parse_prefixed(value: str, prefix: str) -> int:
        raw = str(value).removeprefix(prefix)
        if not raw.isdigit() or int(raw) < 1:
            raise ResourceNotFoundError(prefix.rstrip("_"), value)
        return int(raw)

    @staticmethod
    def _validate_configuration(base: dict, n_samples: int) -> dict:
        unknown = set(base) - set(DEFAULT_CONFIGURATION) - {"vns_init"}
        if unknown:
            raise BusinessRuleError(
                f"Unsupported IP-DCA configuration keys: {sorted(unknown)}",
                error_code="INVALID_ALGORITHM_PARAMETERS",
            )
        config = {**DEFAULT_CONFIGURATION, **base}
        k = config["n_clusters"]
        if isinstance(k, bool) or not isinstance(k, int) or not 2 <= k <= n_samples:
            raise BusinessRuleError("n_clusters must be an integer in [2, n_samples].", error_code="INVALID_CLUSTER_COUNT")
        if isinstance(config["max_iter"], bool) or not isinstance(config["max_iter"], int) or config["max_iter"] < 1:
            raise BusinessRuleError("max_iter must be a positive integer.", error_code="INVALID_PARAMETER_VALUE")
        if isinstance(config["n_init"], bool) or not isinstance(config["n_init"], int) or config["n_init"] < 1:
            raise BusinessRuleError("n_init must be a positive integer.", error_code="INVALID_PARAMETER_VALUE")
        if not isinstance(config["t"], (int, float)) or isinstance(config["t"], bool) or config["t"] <= 0:
            raise BusinessRuleError("t must be greater than zero.", error_code="INVALID_PARAMETER_VALUE")
        if not isinstance(config["tol"], (int, float)) or isinstance(config["tol"], bool) or config["tol"] < 0:
            raise BusinessRuleError("tol must be non-negative.", error_code="INVALID_PARAMETER_VALUE")
        if isinstance(config["random_state"], bool) or not isinstance(config["random_state"], int):
            raise BusinessRuleError("random_state must be an integer.", error_code="INVALID_PARAMETER_VALUE")
        if "vns_init" in config and not isinstance(config["vns_init"], bool):
            raise BusinessRuleError("vns_init must be boolean.", error_code="INVALID_PARAMETER_VALUE")
        return config

    def _load_dataset(self, dataset_id: int, preprocessing_run_id: int | None):
        dataset = self.session.get(Dataset, dataset_id)
        if dataset is None:
            raise ResourceNotFoundError("Dataset", dataset_id)
        if dataset.status != Dataset.STATUS_READY:
            raise BusinessRuleError("Dataset must be READY before sensitivity analysis.", error_code="DATASET_NOT_READY")
        if preprocessing_run_id is not None:
            prep = self.session.get(PreprocessingRun, preprocessing_run_id)
            if prep is None or prep.dataset_id != dataset_id:
                raise ResourceNotFoundError("Preprocessing run", preprocessing_run_id)
            if prep.status != PreprocessingRun.STATUS_COMPLETED or not prep.output_file_path or not Path(prep.output_file_path).is_file():
                raise BusinessRuleError("Preprocessing run must be COMPLETED and its output file must exist.", error_code="INVALID_PREPROCESSING_RUN")
            frame = pd.read_csv(prep.output_file_path)
            prep_config = self.session.get(PreprocessingConfig, prep.config_id)
            target = prep_config.target_column if prep_config else None
        else:
            if not dataset.file_path or not Path(dataset.file_path).is_file():
                raise ResourceNotFoundError("Dataset file", dataset_id)
            frame = pd.read_csv(
                dataset.file_path,
                encoding=dataset.encoding,
                sep=dataset.delimiter,
                header=0 if dataset.has_header else None,
            )
            if not dataset.has_header:
                frame.columns = [f"feature_{i}" for i in range(frame.shape[1])]
            target = dataset.target_column
        features = [column for column in frame.columns if column != target]
        if not features:
            raise BusinessRuleError("No clustering features are available.", error_code="NO_FEATURES")
        try:
            X = frame[features].to_numpy(dtype=float)
        except (TypeError, ValueError) as exc:
            raise BusinessRuleError("Input features must be numeric. Run preprocessing with categorical encoding.", error_code="NON_NUMERIC_FEATURES") from exc
        if X.ndim != 2 or X.shape[0] < 2 or X.shape[1] == 0 or not np.isfinite(X).all():
            raise BusinessRuleError("Input data contains empty or non-finite values.", error_code="INVALID_DATASET_VALUES")
        return X

    def create(self, payload: SensitivityAnalysisCreate):
        dataset_id = self._parse_prefixed(payload.dataset_id, "ds_")
        preprocessing_id = self._parse_prefixed(payload.preprocessing_run_id, "pr_") if payload.preprocessing_run_id else None
        X = self._load_dataset(dataset_id, preprocessing_id)
        base = self._validate_configuration(payload.base_configuration, len(X))
        if payload.analysis_type == "PARAMETER":
            variations = [item.model_dump() for item in payload.parameters]
            for variation in variations:
                name = variation["parameter_name"]
                if name not in SUPPORTED_PARAMETERS:
                    raise BusinessRuleError(
                        f"Parameter '{name}' is not supported for sensitivity analysis. Supported parameters: {sorted(SUPPORTED_PARAMETERS)}",
                        error_code="UNSUPPORTED_SENSITIVITY_PARAMETER",
                    )
                for value in variation["values"]:
                    trial = dict(base)
                    trial[name] = value
                    self._validate_configuration(trial, len(X))
            combinations = 1
            for item in variations:
                combinations *= len(item["values"])
            if combinations * payload.n_runs > 500:
                raise BusinessRuleError("The sensitivity design exceeds 500 runs.", error_code="TOO_MANY_SENSITIVITY_RUNS")
            parameter_config = {"base_configuration": base, "parameters": variations}
            methods = None
            total_runs = combinations * payload.n_runs
        else:
            if len(payload.initialization_methods) * payload.n_runs > 500:
                raise BusinessRuleError("The initialization design exceeds 500 runs.", error_code="TOO_MANY_SENSITIVITY_RUNS")
            parameter_config = {"base_configuration": base}
            methods = list(payload.initialization_methods)
            total_runs = len(methods) * payload.n_runs

        analysis = SensitivityAnalysis(
            dataset_id=dataset_id,
            preprocessing_run_id=preprocessing_id,
            name=payload.name,
            analysis_type=payload.analysis_type,
            algorithm=payload.algorithm,
            n_clusters=base["n_clusters"],
            parameter_config=parameter_config,
            initialization_methods=methods,
            n_runs=payload.n_runs,
            metrics=list(payload.evaluation_metrics),
            random_state=int(base.get("random_state", 42)),
            status=SensitivityAnalysis.STATUS_PENDING,
            progress_percentage=0,
        )
        run_number = 0
        if payload.analysis_type == "PARAMETER":
            names = [item["parameter_name"] for item in variations]
            value_sets = [item["values"] for item in variations]
            for values in product(*value_sets):
                parameter_values = dict(zip(names, values))
                for repetition in range(payload.n_runs):
                    run_number += 1
                    analysis.runs.append(SensitivityRun(
                        run_number=run_number,
                        parameter_values=parameter_values,
                        random_seed=analysis.random_state + repetition,
                        status=SensitivityRun.STATUS_PENDING,
                    ))
        else:
            for method in methods:
                for repetition in range(payload.n_runs):
                    run_number += 1
                    analysis.runs.append(SensitivityRun(
                        run_number=run_number,
                        parameter_values={},
                        initialization_method=method,
                        random_seed=analysis.random_state + repetition,
                        status=SensitivityRun.STATUS_PENDING,
                    ))
        self.session.add(analysis)
        self.session.commit()
        self.session.refresh(analysis)
        return analysis

    def get(self, analysis_id: str):
        item = self.session.query(SensitivityAnalysis).options(selectinload(SensitivityAnalysis.runs)).filter(
            SensitivityAnalysis.id == self.parse_id(analysis_id)
        ).one_or_none()
        if item is None:
            raise ResourceNotFoundError("Sensitivity analysis", analysis_id)
        return item

    def list(self, page=1, page_size=10, status_filter=None, dataset_id=None):
        query = self.session.query(SensitivityAnalysis)
        if dataset_id:
            did = self._parse_prefixed(dataset_id, "ds_")
            query = query.filter(SensitivityAnalysis.dataset_id == did)
        if status_filter:
            query = query.filter(SensitivityAnalysis.status == status_filter.upper())
        total = query.count()
        rows = query.order_by(SensitivityAnalysis.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
        return rows, total

    def cancel(self, analysis_id: str):
        item = self.get(analysis_id)
        if item.status not in (SensitivityAnalysis.STATUS_PENDING, SensitivityAnalysis.STATUS_RUNNING):
            raise ResourceConflictError("Sensitivity analysis cannot be cancelled in its current state.", error_code="TASK_CANNOT_BE_CANCELLED")
        item.status = SensitivityAnalysis.STATUS_CANCELLED
        for run in item.runs:
            if run.status == SensitivityRun.STATUS_PENDING:
                run.status = SensitivityRun.STATUS_CANCELLED
        self.session.commit()
        self.session.refresh(item)
        return item

    def serialize(self, item, include_runs=False):
        data = {
            "analysis_id": self.public_id(item.id),
            "name": item.name,
            "dataset_id": f"ds_{item.dataset_id}",
            "preprocessing_run_id": f"pr_{item.preprocessing_run_id}" if item.preprocessing_run_id else None,
            "analysis_type": item.analysis_type,
            "algorithm": item.algorithm,
            "base_configuration": item.parameter_config.get("base_configuration", {}),
            "parameter_variations": item.parameter_config.get("parameters", []),
            "initialization_methods": item.initialization_methods,
            "n_runs": item.n_runs,
            "evaluation_metrics": item.metrics,
            "status": item.status,
            "progress": item.progress_percentage,
            "error_message": item.error_message,
            "created_at": item.created_at.isoformat() if item.created_at else None,
        }
        if include_runs:
            data["runs"] = [{
                "run_number": run.run_number,
                "parameter_values": run.parameter_values,
                "initialization_method": run.initialization_method,
                "random_seed": run.random_seed,
                "metric_results": run.metric_results,
                "runtime_seconds": run.runtime_seconds,
                "status": run.status,
                "error_message": run.error_message,
            } for run in item.runs]
        return data

    @staticmethod
    def _metric_values(X, labels, result, metrics, random_state=42):
        values = {}
        need_cluster_scores = "SILHOUETTE" in metrics or "DAVIES_BOULDIN" in metrics
        dbi = sil = None
        if need_cluster_scores:
            _, dbi, sil, _ = score_clustering(
                X,
                labels,
                None,
                random_state=random_state,
                sample_limit=METRIC_SAMPLE_LIMIT,
            )
        for metric in metrics:
            value = None
            if metric == "MSSC":
                value = float(result["mssc"])
            elif metric == "SILHOUETTE":
                value = sil
            elif metric == "DAVIES_BOULDIN":
                value = dbi
            values[metric] = value if value is None or np.isfinite(value) else None
        # Preserve a useful common set in result responses even if not requested.
        values["iterations"] = int(result.get("iterations", 0))
        values["penalized_objective"] = float(result.get("penalized_objective", 0.0))
        return values

    @staticmethod
    def _load_input(db: Session, item: SensitivityAnalysis):
        dataset = db.get(Dataset, item.dataset_id)
        if dataset is None:
            raise RuntimeError("Dataset no longer exists")
        if item.preprocessing_run_id:
            prep = db.get(PreprocessingRun, item.preprocessing_run_id)
            if prep is None or not prep.output_file_path or not Path(prep.output_file_path).is_file():
                raise RuntimeError("Preprocessed data file is unavailable")
            frame = pd.read_csv(prep.output_file_path)
            config = db.get(PreprocessingConfig, prep.config_id)
            target = config.target_column if config else None
        else:
            if not dataset.file_path or not Path(dataset.file_path).is_file():
                raise RuntimeError("Dataset file is unavailable")
            frame = pd.read_csv(dataset.file_path, encoding=dataset.encoding, sep=dataset.delimiter,
                                header=0 if dataset.has_header else None)
            if not dataset.has_header:
                frame.columns = [f"feature_{i}" for i in range(frame.shape[1])]
            target = dataset.target_column
        features = [column for column in frame.columns if column != target]
        X = frame[features].to_numpy(dtype=float)
        if X.ndim != 2 or X.shape[0] < 2 or X.shape[1] == 0 or not np.isfinite(X).all():
            raise RuntimeError("Sensitivity input contains empty or non-finite feature values")
        return X

    @staticmethod
    def run_background(analysis_id: int):
        with SessionLocal() as db:
            item = db.query(SensitivityAnalysis).options(selectinload(SensitivityAnalysis.runs)).filter_by(id=analysis_id).one_or_none()
            if item is None or item.status != SensitivityAnalysis.STATUS_PENDING:
                return
            item.status = SensitivityAnalysis.STATUS_RUNNING
            item.started_at = datetime.now(timezone.utc).replace(tzinfo=None)
            db.commit()
            started_all = time.perf_counter()
            try:
                X = SensitivityAnalysisService._load_input(db, item)
                base = dict(item.parameter_config["base_configuration"])
                total = len(item.runs)
                variations = item.parameter_config.get("parameters", [])
                for index, run in enumerate(item.runs, start=1):
                    db.refresh(item)
                    if item.status == SensitivityAnalysis.STATUS_CANCELLED:
                        run.status = SensitivityRun.STATUS_CANCELLED
                        db.commit()
                        return
                    run.status = SensitivityRun.STATUS_RUNNING
                    db.commit()
                    started = time.perf_counter()
                    try:
                        config = dict(base)
                        config.update(run.parameter_values or {})
                        method = run.initialization_method
                        vns_init = (method == "VNS") if method else bool(config.pop("vns_init", False))
                        seed = int(run.random_seed if run.random_seed is not None else item.random_state or 42)
                        result = ip_dca(
                            X,
                            n_clusters=config["n_clusters"],
                            t=float(config["t"]),
                            max_iter=int(config["max_iter"]),
                            tol=float(config["tol"]),
                            random_state=seed,
                            n_init=int(config["n_init"]),
                            vns_init=vns_init,
                        )
                        run.metric_results = SensitivityAnalysisService._metric_values(
                            X, result["labels"], result, item.metrics, random_state=seed
                        )
                        run.runtime_seconds = time.perf_counter() - started
                        run.status = SensitivityRun.STATUS_COMPLETED
                    except Exception as exc:
                        run.runtime_seconds = time.perf_counter() - started
                        run.status = SensitivityRun.STATUS_FAILED
                        run.error_message = str(exc)[:4000]
                    db.commit()
                    item.progress_percentage = round(index / total * 100, 2) if total else 100
                    db.commit()
                db.refresh(item)
                if item.status == SensitivityAnalysis.STATUS_CANCELLED:
                    return
                completed = sum(run.status == SensitivityRun.STATUS_COMPLETED for run in item.runs)
                failed = sum(run.status == SensitivityRun.STATUS_FAILED for run in item.runs)
                item.status = SensitivityAnalysis.STATUS_COMPLETED if completed and not failed else (
                    SensitivityAnalysis.STATUS_FAILED if not completed else SensitivityAnalysis.STATUS_COMPLETED
                )
                item.progress_percentage = 100
                item.completed_at = datetime.now(timezone.utc).replace(tzinfo=None)
                if failed:
                    item.error_message = f"{failed} of {total} runs failed. See individual run error messages."
                item.parameter_config = {**item.parameter_config, "total_runtime_seconds": time.perf_counter() - started_all}
                db.commit()
            except Exception as exc:
                db.rollback()
                item = db.get(SensitivityAnalysis, analysis_id)
                if item is not None and item.status != SensitivityAnalysis.STATUS_CANCELLED:
                    item.status = SensitivityAnalysis.STATUS_FAILED
                    item.error_message = str(exc)[:4000]
                    item.completed_at = datetime.now(timezone.utc).replace(tzinfo=None)
                    db.commit()

    def results(self, analysis_id: str):
        item = self.get(analysis_id)
        runs = [run for run in item.runs if run.status == SensitivityRun.STATUS_COMPLETED]
        if item.analysis_type == SensitivityAnalysis.TYPE_PARAMETER:
            groups: dict[tuple, list] = {}
            names = [entry["parameter_name"] for entry in item.parameter_config.get("parameters", [])]
            for run in runs:
                key = tuple((name, (run.parameter_values or {}).get(name)) for name in names)
                groups.setdefault(key, []).append(run)
            results = []
            for key, group in groups.items():
                metrics = {}
                for metric in item.metrics:
                    values = [float(r.metric_results[metric]) for r in group if r.metric_results and r.metric_results.get(metric) is not None]
                    metrics[metric.lower()] = {
                        "mean": float(np.mean(values)) if values else None,
                        "standard_deviation": float(np.std(values, ddof=1)) if len(values) > 1 else (0.0 if values else None),
                    }
                runtimes = [r.runtime_seconds for r in group if r.runtime_seconds is not None]
                results.append({
                    "parameter_values": dict(key),
                    "parameter_value": next(iter(dict(key).values())) if len(key) == 1 else None,
                    "metrics": metrics,
                    "runtime_seconds": float(np.mean(runtimes)) if runtimes else None,
                    "successful_runs": len(group),
                    "requested_runs": item.n_runs,
                })
            return {"analysis_id": self.public_id(item.id), "analysis_type": item.analysis_type,
                    "parameter_name": names[0] if len(names) == 1 else None, "status": item.status, "results": results}
        groups = {}
        for run in runs:
            groups.setdefault(run.initialization_method, []).append(run)
        results = []
        for method, group in groups.items():
            metrics = {}
            for metric in item.metrics:
                values = [float(r.metric_results[metric]) for r in group if r.metric_results and r.metric_results.get(metric) is not None]
                metrics[metric.lower()] = {
                    "mean": float(np.mean(values)) if values else None,
                    "standard_deviation": float(np.std(values, ddof=1)) if len(values) > 1 else (0.0 if values else None),
                }
            runtimes = [r.runtime_seconds for r in group if r.runtime_seconds is not None]
            results.append({"initialization_method": method, "metrics": metrics,
                            "runtime_seconds": float(np.mean(runtimes)) if runtimes else None,
                            "successful_runs": len(group), "requested_runs": item.n_runs})
        return {"analysis_id": self.public_id(item.id), "analysis_type": item.analysis_type,
                "status": item.status, "results": results}

    def chart(self, analysis_id: str, metric: str, group_by: str | None = None):
        item = self.get(analysis_id)
        metric = metric.upper()
        if metric not in item.metrics:
            raise BusinessRuleError(f"Metric '{metric}' was not requested for this analysis.", error_code="METRIC_NOT_AVAILABLE")
        data = self.results(analysis_id)
        points = []
        if item.analysis_type == SensitivityAnalysis.TYPE_PARAMETER:
            names = [entry["parameter_name"] for entry in item.parameter_config.get("parameters", [])]
            if len(names) > 1 and (group_by not in names):
                raise BusinessRuleError("For multi-parameter analysis, group_by must identify one parameter.", error_code="INVALID_CHART_GROUP")
            selected = group_by or names[0]
            for row in data["results"]:
                value = row["parameter_values"].get(selected)
                metric_data = row["metrics"].get(metric.lower(), {})
                if value is not None and metric_data.get("mean") is not None:
                    points.append({"x": value, "y": metric_data["mean"], "standard_deviation": metric_data["standard_deviation"]})
            x_axis = selected
        else:
            for row in data["results"]:
                metric_data = row["metrics"].get(metric.lower(), {})
                if metric_data.get("mean") is not None:
                    points.append({"x": row["initialization_method"], "y": metric_data["mean"], "standard_deviation": metric_data["standard_deviation"]})
            x_axis = "initialization_method"
        return {"analysis_id": self.public_id(item.id), "x_axis": x_axis,
                "y_axis": metric.lower(), "points": points,
                # Artifact persistence is handled by the dedicated Artifact module.
                "chart_artifact_id": None}
