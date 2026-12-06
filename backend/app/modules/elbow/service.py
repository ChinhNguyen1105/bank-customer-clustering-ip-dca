from __future__ import annotations

import math
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sqlalchemy.orm import Session

from app.algorithms.ip_dca.dca import ip_dca
from app.algorithms.ip_dca.elbow_dca import estimate_elbow_k
from app.core.config import settings
from app.core.database import SessionLocal
from app.core.exceptions import BusinessRuleError, ResourceConflictError, ResourceNotFoundError
from app.modules.datasets.models import Dataset
from app.modules.datasets.repository import DatasetRepository
from app.modules.elbow.models import ElbowSearch, ElbowSearchResult
from app.modules.elbow.repository import ElbowSearchRepository
from app.modules.elbow.schemas import ElbowSearchCreate
from app.modules.preprocessing.models import PreprocessingConfig, PreprocessingRun
from app.modules.artifacts.registration import register_managed_artifact


class _SearchCancelled(Exception):
    pass


class ElbowSearchService:
    def __init__(self, session: Session):
        self.session = session
        self.repo = ElbowSearchRepository(session)
        self.datasets = DatasetRepository(session)

    @staticmethod
    def parse_id(value: str | int) -> int:
        raw = str(value).strip()
        if raw.startswith("elbow_"):
            raw = raw[6:]
        if not raw.isdigit() or int(raw) <= 0:
            raise ResourceNotFoundError("Elbow search", value)
        return int(raw)

    @staticmethod
    def public_id(value: int) -> str:
        return f"elbow_{value}"

    @staticmethod
    def parse_prefixed_id(value: str, prefix: str) -> int:
        raw = str(value).strip()
        if raw.startswith(prefix):
            raw = raw[len(prefix):]
        if not raw.isdigit() or int(raw) <= 0:
            raise ResourceNotFoundError(prefix.rstrip("_"), value)
        return int(raw)

    def create(self, payload: ElbowSearchCreate) -> ElbowSearch:
        dataset_id = self.parse_prefixed_id(payload.dataset_id, "ds_")
        dataset = self.datasets.get_by_id(dataset_id)
        if dataset is None:
            raise ResourceNotFoundError("Dataset", payload.dataset_id)
        if dataset.status != Dataset.STATUS_READY:
            raise BusinessRuleError("Dataset must be READY before Elbow Search.", error_code="DATASET_INVALID")

        prep = None
        if payload.preprocessing_run_id:
            prep_id = self.parse_prefixed_id(payload.preprocessing_run_id, "pr_")
            prep = self.session.get(PreprocessingRun, prep_id)
            if prep is None or prep.dataset_id != dataset_id:
                raise ResourceNotFoundError("Preprocessing run", payload.preprocessing_run_id)
            if prep.status != PreprocessingRun.STATUS_COMPLETED:
                raise BusinessRuleError("Preprocessing run must be COMPLETED.", error_code="INVALID_PREPROCESSING_RUN")
            if not prep.output_file_path or not Path(prep.output_file_path).is_file():
                raise ResourceNotFoundError("Preprocessed data", payload.preprocessing_run_id)

        cfg = payload.configuration
        if dataset.row_count and cfg.k_max >= dataset.row_count:
            raise BusinessRuleError("k_max must be smaller than the dataset sample count.", error_code="INVALID_K_RANGE")
        if cfg.sample_size is not None and cfg.sample_size < cfg.k_max:
            raise BusinessRuleError("sample_size must be at least k_max.", error_code="INVALID_SAMPLE_SIZE")

        search = ElbowSearch(
            name=payload.name,
            dataset_id=dataset_id,
            preprocessing_run_id=prep.id if prep else None,
            min_k=cfg.k_min,
            max_k=cfg.k_max,
            step=cfg.step,
            n_init=cfg.n_init,
            max_iter=cfg.max_iter,
            sample_size=cfg.sample_size,
            random_state=cfg.random_state,
            vns_init=cfg.vns_init,
            objective_type=cfg.objective_code,
            status=ElbowSearch.STATUS_PENDING,
            progress_percentage=0.0,
        )
        try:
            self.repo.create(search)
            self.session.commit()
            self.session.refresh(search)
            return search
        except Exception:
            self.session.rollback()
            raise

    def get(self, search_id: str | int) -> ElbowSearch:
        parsed = self.parse_id(search_id)
        item = self.repo.get(parsed)
        if item is None:
            raise ResourceNotFoundError("Elbow search", search_id)
        return item

    def list(self, dataset_id: str | None = None, status: str | None = None,
             page: int = 1, page_size: int = 10):
        did = self.parse_prefixed_id(dataset_id, "ds_") if dataset_id else None
        return self.repo.list(dataset_id=did, status=status, page=page, page_size=page_size)

    def cancel(self, search_id: str | int) -> ElbowSearch:
        item = self.get(search_id)
        if item.status not in {ElbowSearch.STATUS_PENDING, ElbowSearch.STATUS_RUNNING}:
            raise ResourceConflictError("Elbow Search cannot be cancelled in its current state.", error_code="TASK_CANNOT_BE_CANCELLED")
        item.status = ElbowSearch.STATUS_CANCELLED
        item.completed_at = datetime.now(timezone.utc)
        self.session.commit()
        self.session.refresh(item)
        return item

    def select_k(self, search_id: str | int, selected_k: int) -> ElbowSearch:
        item = self.get(search_id)
        if item.status != ElbowSearch.STATUS_COMPLETED:
            raise ResourceConflictError("K can only be selected after Elbow Search completes.", error_code="SEARCH_NOT_COMPLETED")
        valid_ks = {row.k for row in item.results}
        if selected_k not in valid_ks:
            raise BusinessRuleError("selected_k must be one of the evaluated K values.", error_code="K_NOT_EVALUATED")
        item.selected_k = selected_k
        self.session.commit()
        self.session.refresh(item)
        return item

    @staticmethod
    def _load_features(db: Session, search: ElbowSearch) -> np.ndarray:
        dataset = db.get(Dataset, search.dataset_id)
        if dataset is None or dataset.status == Dataset.STATUS_DELETED:
            raise ValueError("The source dataset is unavailable.")

        if search.preprocessing_run_id:
            prep = db.get(PreprocessingRun, search.preprocessing_run_id)
            if prep is None or not prep.output_file_path:
                raise ValueError("The preprocessing output is unavailable.")
            frame = pd.read_csv(prep.output_file_path)
            config = db.get(PreprocessingConfig, prep.config_id)
            if config and config.target_column and config.target_column in frame.columns:
                frame = frame.drop(columns=[config.target_column])
        else:
            frame = pd.read_csv(
                dataset.file_path,
                encoding=dataset.encoding,
                sep=dataset.delimiter,
                header=0 if dataset.has_header else None,
            )
            if not dataset.has_header:
                frame.columns = [f"feature_{index}" for index in range(frame.shape[1])]
            if dataset.target_column and dataset.target_column in frame.columns:
                frame = frame.drop(columns=[dataset.target_column])

        non_numeric = [column for column in frame.columns if not pd.api.types.is_numeric_dtype(frame[column])]
        if non_numeric:
            raise ValueError(f"Elbow Search requires numeric features; encode: {non_numeric}")
        X = frame.to_numpy(dtype=float)
        if X.ndim != 2 or X.shape[0] < 4 or X.shape[1] == 0:
            raise ValueError("Elbow Search requires at least four rows and one feature.")
        if not np.isfinite(X).all():
            raise ValueError("Clustering input contains missing or non-finite values.")
        return X

    @staticmethod
    def _render_chart(search: ElbowSearch, rows: list[ElbowSearchResult]) -> str:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt

        output_dir = (settings.storage_path / "elbow" / f"elbow_search_{search.id}").resolve()
        output_dir.mkdir(parents=True, exist_ok=True)
        output_path = output_dir / "elbow_chart.png"
        ks = [row.k for row in rows]
        values = [float(row.soft_mssc if row.soft_mssc is not None else row.mssc) for row in rows]
        fig, ax = plt.subplots(figsize=(8, 5))
        ax.plot(ks, values, marker="o")
        if search.estimated_k in ks:
            idx = ks.index(search.estimated_k)
            ax.scatter([ks[idx]], [values[idx]], label=f"Estimated elbow: K={search.estimated_k}")
            ax.axvline(search.estimated_k, linestyle="--", alpha=0.5)
            ax.legend()
        ax.set_xticks(ks)
        ax.set_xlabel("Number of clusters (K)")
        ax.set_ylabel(search.objective_type)
        ax.set_title(search.name or f"Elbow Search {search.id}")
        ax.grid(True, alpha=0.3)
        fig.tight_layout()
        fig.savefig(output_path, dpi=160)
        plt.close(fig)
        return str(output_path)

    @staticmethod
    def run_background(search_id: int) -> None:
        with SessionLocal() as db:
            service = ElbowSearchService(db)
            search = service.repo.get(search_id)
            if search is None or search.status != ElbowSearch.STATUS_PENDING:
                return
            search.status = ElbowSearch.STATUS_RUNNING
            db.commit()
            started = time.perf_counter()
            try:
                X = service._load_features(db, search)
                ks = list(range(search.min_k, search.max_k + 1, search.step))
                if len(ks) < 3:
                    raise ValueError("At least three K values are required to estimate an elbow.")
                if ks[-1] >= X.shape[0]:
                    raise ValueError("Every K must be smaller than the number of samples.")
                if search.sample_size and X.shape[0] > search.sample_size:
                    rng = np.random.default_rng(search.random_state)
                    indices = np.sort(rng.choice(X.shape[0], size=search.sample_size, replace=False))
                    X = X[indices]
                if ks[-1] >= X.shape[0]:
                    raise ValueError("max_k must be smaller than the sampled row count.")

                total_inits = len(ks) * search.n_init
                completed_inits = 0
                all_rows: list[ElbowSearchResult] = []
                objective_values: list[float] = []
                for k in ks:
                    db.refresh(search)
                    if search.status == ElbowSearch.STATUS_CANCELLED:
                        raise _SearchCancelled()
                    run_started = time.perf_counter()

                    def on_init(done: int, total: int) -> None:
                        nonlocal completed_inits
                        db.refresh(search)
                        if search.status == ElbowSearch.STATUS_CANCELLED:
                            raise _SearchCancelled()
                        completed_inits += 1
                        search.progress_percentage = round(100.0 * completed_inits / total_inits, 2)
                        db.commit()

                    result = ip_dca(
                        X,
                        n_clusters=k,
                        t=10.0,
                        max_iter=search.max_iter,
                        tol=1e-6,
                        random_state=int(search.random_state or 0) + k,
                        n_init=search.n_init,
                        progress_callback=on_init,
                        vns_init=search.vns_init,
                    )
                    row = ElbowSearchResult(
                        elbow_search_id=search.id,
                        k=k,
                        mssc=float(result["mssc"]),
                        soft_mssc=float(result["soft_mssc"]),
                        hard_mssc=float(result["hard_mssc"]),
                        penalty=float(result["penalty"]),
                        normalized_penalty=float(result["normalized_penalty"]),
                        penalized_objective=float(result["penalized_objective"]),
                        clusters_found=int(len(np.unique(result["labels"]))),
                        iterations=int(result["iterations"]),
                        runtime_seconds=round(time.perf_counter() - run_started, 4),
                    )
                    db.add(row)
                    db.commit()
                    all_rows.append(row)
                    objective_values.append(float(result["soft_mssc"]))

                estimated = estimate_elbow_k(ks, objective_values)
                db.refresh(search)
                if search.status == ElbowSearch.STATUS_CANCELLED:
                    raise _SearchCancelled()
                search.estimated_k = estimated
                search.progress_percentage = 100.0
                search.completed_at = datetime.now(timezone.utc)
                search.status = ElbowSearch.STATUS_COMPLETED
                db.commit()
                db.refresh(search)
                search.chart_path = service._render_chart(search, all_rows)
                register_managed_artifact(db, "elbow_search", search.id, search.chart_path, "ELBOW_CHART")
                db.commit()
            except _SearchCancelled:
                db.rollback()
                current = db.get(ElbowSearch, search_id)
                if current:
                    current.status = ElbowSearch.STATUS_CANCELLED
                    current.completed_at = datetime.now(timezone.utc)
                    db.commit()
            except Exception as exc:
                db.rollback()
                current = db.get(ElbowSearch, search_id)
                if current:
                    current.status = ElbowSearch.STATUS_FAILED
                    current.error_message = str(exc)[:2000]
                    current.completed_at = datetime.now(timezone.utc)
                    db.commit()

    @staticmethod
    def serialize(search: ElbowSearch, *, include_results: bool = False) -> dict:
        data = {
            "elbow_search_id": ElbowSearchService.public_id(search.id),
            "name": search.name,
            "dataset_id": f"ds_{search.dataset_id}",
            "preprocessing_run_id": f"pr_{search.preprocessing_run_id}" if search.preprocessing_run_id else None,
            "status": search.status,
            "progress": search.progress_percentage,
            "configuration": {
                "k_min": search.min_k,
                "k_max": search.max_k,
                "step": search.step,
                "n_init": search.n_init,
                "max_iter": search.max_iter,
                "random_state": search.random_state,
                "vns_init": search.vns_init,
                "sample_size": search.sample_size,
                "objective_code": search.objective_type,
            },
            "estimated_k": search.estimated_k,
            "selected_k": search.selected_k,
            "error_message": search.error_message,
            "created_at": search.created_at,
            "completed_at": search.completed_at,
        }
        if include_results:
            data["results"] = [ElbowSearchService.serialize_result(row) for row in search.results]
        return data

    @staticmethod
    def serialize_result(row: ElbowSearchResult) -> dict:
        return {
            "k": row.k,
            "mssc": row.mssc,
            "soft_mssc": row.soft_mssc,
            "hard_mssc": row.hard_mssc,
            "penalty": row.penalty,
            "normalized_penalty": row.normalized_penalty,
            "penalized_objective": row.penalized_objective,
            "clusters_found": row.clusters_found,
            "iterations": row.iterations,
            "runtime_seconds": row.runtime_seconds,
        }
