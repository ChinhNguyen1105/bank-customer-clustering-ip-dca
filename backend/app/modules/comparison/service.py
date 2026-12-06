from __future__ import annotations
import json
import time
from datetime import datetime, timezone
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score, davies_bouldin_score
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import SessionLocal
from app.core.exceptions import ResourceNotFoundError, ResourceConflictError, BusinessRuleError
from app.modules.comparison.models import AlgorithmComparison, ComparisonRun
from app.modules.comparison.schemas import AlgorithmComparisonCreate
from app.modules.datasets.models import Dataset
from app.modules.preprocessing.models import PreprocessingRun, PreprocessingConfig
from app.algorithms.ip_dca.dca import ip_dca, hard_mssc_objective
from app.modules.artifacts.registration import register_managed_artifact

# Registry is the source of truth for the API's `supported` flag.
ALGORITHM_REGISTRY = {
    "IP_DCA": {"name": "IP-DCA", "runner": "ip_dca"},
    "KMEANS": {"name": "K-Means", "runner": "kmeans"},
}
ALGORITHM_CATALOG = [
    {"algorithm_code": "IP_DCA", "name": "IP-DCA"},
    {"algorithm_code": "KMEANS", "name": "K-Means"},
    {"algorithm_code": "FCM", "name": "Fuzzy C-Means"},
    {"algorithm_code": "HIERARCHICAL", "name": "Hierarchical Clustering"},
]

class AlgorithmComparisonService:
    def __init__(self, session: Session): self.session = session

    @staticmethod
    def public_id(value: int) -> str: return f"cmp_{value}"

    @staticmethod
    def parse_id(value: str) -> int:
        raw = str(value).removeprefix("cmp_")
        if not raw.isdigit() or int(raw) < 1: raise ResourceNotFoundError("Algorithm comparison", value)
        return int(raw)

    def algorithms(self):
        return [{**item, "supported": item["algorithm_code"] in ALGORITHM_REGISTRY}
                for item in ALGORITHM_CATALOG]

    def create(self, payload: AlgorithmComparisonCreate):
        dataset_id = self._parse_prefixed(payload.dataset_id, "ds_")
        dataset = self.session.get(Dataset, dataset_id)
        if dataset is None: raise ResourceNotFoundError("Dataset", payload.dataset_id)
        if dataset.status != Dataset.STATUS_READY:
            raise BusinessRuleError("Dataset must be READY before comparison.", error_code="DATASET_NOT_READY")
        prep = None
        if payload.preprocessing_run_id:
            prep_id = self._parse_prefixed(payload.preprocessing_run_id, "pr_")
            prep = self.session.get(PreprocessingRun, prep_id)
            if prep is None or prep.dataset_id != dataset_id: raise ResourceNotFoundError("Preprocessing run", payload.preprocessing_run_id)
            if prep.status != PreprocessingRun.STATUS_COMPLETED or not prep.output_file_path or not Path(prep.output_file_path).is_file():
                raise BusinessRuleError("Preprocessing run must be COMPLETED and its output file must exist.", error_code="INVALID_PREPROCESSING_RUN")
        configs = []
        for item in payload.algorithms:
            code = item.algorithm_code.upper()
            if code not in ALGORITHM_REGISTRY:
                raise BusinessRuleError(f"Algorithm {code} is not supported by this backend.", error_code="UNSUPPORTED_ALGORITHM")
            params = dict(item.parameters)
            k = params.get("n_clusters")
            if isinstance(k, bool) or not isinstance(k, int) or k < 2:
                raise BusinessRuleError("n_clusters must be an integer >= 2.", error_code="INVALID_CLUSTER_COUNT")
            if code == "IP_DCA":
                allowed = {"n_clusters", "t", "max_iter", "tol", "random_state", "n_init", "vns_init"}
                unknown = set(params) - allowed
                if unknown: raise BusinessRuleError(f"Unsupported IP-DCA parameters: {sorted(unknown)}", error_code="INVALID_ALGORITHM_PARAMETERS")
            elif code == "KMEANS":
                allowed = {"n_clusters", "random_state", "n_init", "max_iter", "tol", "algorithm"}
                unknown = set(params) - allowed
                if unknown: raise BusinessRuleError(f"Unsupported K-Means parameters: {sorted(unknown)}", error_code="INVALID_ALGORITHM_PARAMETERS")
            configs.append((code, params))
        cluster_counts = {p["n_clusters"] for _, p in configs}
        if len(cluster_counts) != 1: raise BusinessRuleError("All algorithms must use the same n_clusters.", error_code="INCOMPARABLE_CLUSTER_COUNTS")
        n_clusters = cluster_counts.pop()
        if dataset.row_count is not None and n_clusters > dataset.row_count:
            raise BusinessRuleError("n_clusters cannot exceed the dataset sample count.", error_code="INVALID_CLUSTER_COUNT")
        item = AlgorithmComparison(dataset_id=dataset_id, preprocessing_run_id=prep.id if prep else None,
            name=payload.name, n_clusters=n_clusters, metrics=list(payload.evaluation_metrics),
            random_state=configs[0][1].get("random_state", 42), status=AlgorithmComparison.STATUS_PENDING, progress_percentage=0)
        for code, params in configs:
            item.runs.append(ComparisonRun(algorithm_code=code, parameters=params, status="PENDING"))
        self.session.add(item); self.session.commit(); self.session.refresh(item)
        return item

    @staticmethod
    def _parse_prefixed(value, prefix):
        raw = str(value).removeprefix(prefix)
        if not raw.isdigit() or int(raw) < 1: raise ResourceNotFoundError(prefix.rstrip("_"), value)
        return int(raw)

    def get(self, comparison_id):
        item = self.session.get(AlgorithmComparison, self.parse_id(comparison_id))
        if item is None: raise ResourceNotFoundError("Algorithm comparison", comparison_id)
        return item

    def list(self, page=1, page_size=10, status_filter=None):
        q = self.session.query(AlgorithmComparison)
        if status_filter: q = q.filter(AlgorithmComparison.status == status_filter.upper())
        total = q.count()
        rows = q.order_by(AlgorithmComparison.created_at.desc()).offset((page-1)*page_size).limit(page_size).all()
        return rows, total

    def cancel(self, comparison_id):
        item = self.get(comparison_id)
        if item.status not in (AlgorithmComparison.STATUS_PENDING, AlgorithmComparison.STATUS_RUNNING):
            raise ResourceConflictError("Comparison cannot be cancelled in its current state.", error_code="TASK_CANNOT_BE_CANCELLED")
        item.status = AlgorithmComparison.STATUS_CANCELLED
        self.session.commit(); self.session.refresh(item)
        return item

    def serialize(self, item, include_runs=True):
        data = {"comparison_id": self.public_id(item.id), "name": item.name,
            "dataset_id": f"ds_{item.dataset_id}", "preprocessing_run_id": f"pr_{item.preprocessing_run_id}" if item.preprocessing_run_id else None,
            "n_clusters": item.n_clusters, "evaluation_metrics": item.metrics, "status": item.status,
            "progress": item.progress_percentage, "error_message": item.error_message,
            "created_at": item.created_at.isoformat() if item.created_at else None}
        if include_runs:
            data["algorithms"] = [{"algorithm_code": r.algorithm_code, "parameters": r.parameters,
                "status": r.status, "runtime_seconds": r.runtime_seconds, "metrics": r.metrics,
                "error_message": r.error_message} for r in item.runs]
        return data

    @staticmethod
    def _load_input(db, item):
        dataset = db.get(Dataset, item.dataset_id)
        if dataset is None: raise RuntimeError("Dataset no longer exists")
        if item.preprocessing_run_id:
            prep = db.get(PreprocessingRun, item.preprocessing_run_id)
            if prep is None or not prep.output_file_path or not Path(prep.output_file_path).is_file(): raise RuntimeError("Preprocessed data file is unavailable")
            frame = pd.read_csv(prep.output_file_path)
            config = db.get(PreprocessingConfig, prep.config_id)
            target = config.target_column if config else None
            features = [c for c in frame.columns if c != target]
        else:
            frame = pd.read_csv(dataset.file_path, encoding=dataset.encoding, sep=dataset.delimiter, header=0 if dataset.has_header else None)
            if not dataset.has_header: frame.columns = [f"feature_{i}" for i in range(frame.shape[1])]
            target = dataset.target_column
            features = [c for c in frame.columns if c != target]
        if not features: raise RuntimeError("No clustering features are available")
        try: X = frame[features].to_numpy(dtype=float)
        except (TypeError, ValueError) as exc: raise RuntimeError("Comparison input contains non-numeric features. Run preprocessing with categorical encoding.") from exc
        if X.ndim != 2 or X.shape[0] < 2 or X.shape[1] == 0 or not np.isfinite(X).all(): raise RuntimeError("Comparison input contains empty or non-finite values")
        return X

    @staticmethod
    def run_background(comparison_id: int):
        with SessionLocal() as db:
            item = db.get(AlgorithmComparison, comparison_id)
            if item is None or item.status != AlgorithmComparison.STATUS_PENDING: return
            item.status = AlgorithmComparison.STATUS_RUNNING; db.commit()
            started_all = time.perf_counter()
            try:
                X = AlgorithmComparisonService._load_input(db, item)
                if item.n_clusters > len(X): raise ValueError("n_clusters cannot exceed number of samples")
                out_dir = (settings.storage_path / "comparisons" / f"comparison_{item.id}").resolve()
                out_dir.mkdir(parents=True, exist_ok=True)
                total = len(item.runs)
                for index, run in enumerate(item.runs):
                    db.refresh(item)
                    if item.status == AlgorithmComparison.STATUS_CANCELLED: return
                    run.status = "RUNNING"; db.commit()
                    started = time.perf_counter()
                    try:
                        p = dict(run.parameters or {}); code = run.algorithm_code; k = item.n_clusters
                        seed = int(p.pop("random_state", item.random_state or 42))
                        p.pop("n_clusters", None)
                        if code == "IP_DCA":
                            def report_init_progress(done, total_inits):
                                db.refresh(item)
                                if item.status == AlgorithmComparison.STATUS_CANCELLED:
                                    raise _ComparisonCancelled()
                                item.progress_percentage = round((index + done / total_inits) * 100 / total, 2)
                                db.commit()
                            result = ip_dca(X, n_clusters=k, random_state=seed,
                                            progress_callback=report_init_progress, **p)
                            labels = np.asarray(result["labels"], dtype=int)
                            centers = np.asarray(result["centers"], dtype=float)
                        elif code == "KMEANS":
                            model = KMeans(n_clusters=k, random_state=seed, **p)
                            labels = model.fit_predict(X)
                            centers = model.cluster_centers_
                        else: raise ValueError(f"Algorithm {code} is not registered")
                        unique = np.unique(labels)
                        metric_values = {}
                        for metric in item.metrics:
                            value = None
                            if metric == "SILHOUETTE" and 2 <= len(unique) < len(labels): value = float(silhouette_score(X, labels))
                            elif metric == "DAVIES_BOULDIN" and 2 <= len(unique) < len(labels): value = float(davies_bouldin_score(X, labels))
                            elif metric == "MSSC": value = float(hard_mssc_objective(X, labels))
                            metric_values[metric] = value if value is None or np.isfinite(value) else None
                        label_path = out_dir / f"{code.lower()}_labels.npy"; np.save(label_path, labels)
                        run.labels_path = str(label_path); run.centers_data = centers.tolist()
                        run.metrics = metric_values; run.runtime_seconds = time.perf_counter() - started; run.status = "COMPLETED"
                        register_managed_artifact(db, "comparison_run", run.id, label_path, "LABELS")
                    except _ComparisonCancelled:
                        run.runtime_seconds = time.perf_counter() - started
                        run.status = "CANCELLED"
                        db.commit()
                        return
                    except Exception as exc:
                        run.runtime_seconds = time.perf_counter() - started; run.status = "FAILED"; run.error_message = str(exc)
                    db.commit()
                    db.refresh(item)
                    if item.status == AlgorithmComparison.STATUS_CANCELLED: return
                    item.progress_percentage = round((index + 1) * 100 / total, 2); db.commit()
                db.refresh(item)
                item.status = AlgorithmComparison.STATUS_FAILED if all(r.status == "FAILED" for r in item.runs) else AlgorithmComparison.STATUS_COMPLETED
                item.progress_percentage = 100; db.commit()
            except Exception as exc:
                db.rollback(); item = db.get(AlgorithmComparison, comparison_id)
                if item and item.status != AlgorithmComparison.STATUS_CANCELLED:
                    item.status = AlgorithmComparison.STATUS_FAILED; item.error_message = str(exc); item.progress_percentage = 100; db.commit()


class _ComparisonCancelled(Exception):
    """Raised when a running comparison is cancelled between algorithm steps."""
