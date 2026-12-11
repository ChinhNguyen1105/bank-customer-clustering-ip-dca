from __future__ import annotations
import csv, json, time
from datetime import datetime, timezone
from pathlib import Path
import numpy as np
import pandas as pd
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import SessionLocal
from app.core.exceptions import BusinessRuleError, ResourceConflictError, ResourceNotFoundError
from app.modules.datasets.models import Dataset
from app.modules.datasets.repository import DatasetRepository
from app.modules.preprocessing.models import PreprocessingRun, PreprocessingConfig
from app.modules.experiments.models import (Experiment, ExperimentConfig, ExperimentResult,
    ExperimentInitialization, ExperimentStatusLog, ExecutionLog)
from app.modules.experiments.repository import ExperimentRepository
from app.modules.experiments.schemas import ExperimentCreate
from app.modules.artifacts.models import Artifact
from app.modules.artifacts.service import OWNER_COLUMNS, OWNER_MODELS
from app.storage.local_storage import LocalStorage
from app.algorithms.benchmark_data import sample_indices_preserving_clusters
from app.algorithms.compare import METRIC_SAMPLE_LIMIT, score_clustering
from app.algorithms.model.dca import ip_dca

ACTIVE = (Experiment.STATUS_PENDING, Experiment.STATUS_QUEUED, Experiment.STATUS_RUNNING, Experiment.STATUS_CANCELLING)

class ExperimentService:
    def __init__(self, session: Session):
        self.session=session; self.repo=ExperimentRepository(session); self.datasets=DatasetRepository(session)
        self.storage=LocalStorage()

    @staticmethod
    def parse_id(value):
        raw=str(value).strip()
        if raw.startswith("exp_"): raw=raw[4:]
        if not raw.isdigit() or int(raw)<=0: raise ResourceNotFoundError("Experiment",value)
        return int(raw)
    @staticmethod
    def public_id(value): return f"exp_{value}"

    @staticmethod
    def _parse_prefixed(value,prefix):
        raw=str(value).strip()
        if raw.startswith(prefix): raw=raw[len(prefix):]
        if not raw.isdigit() or int(raw)<=0: raise ResourceNotFoundError(prefix.rstrip("_"),value)
        return int(raw)

    def _execution_log(self, experiment_id, message, level="INFO", details=None):
        self.session.add(ExecutionLog(experiment_id=experiment_id, level=level, message=message, details=details))

    def _transition(self, exp, new_status, message):
        old = exp.status
        if old == new_status: return
        exp.status = new_status
        self.session.add(ExperimentStatusLog(experiment_id=exp.id, old_status=old, new_status=new_status, message=message))
        self._execution_log(exp.id, message, details={"old_status": old, "new_status": new_status})

    def create(self, payload: ExperimentCreate):
        dsid=self._parse_prefixed(payload.dataset_id,"ds_")
        dataset=self.datasets.get_by_id(dsid)
        if dataset is None: raise ResourceNotFoundError("Dataset",payload.dataset_id)
        if dataset.status != Dataset.STATUS_READY: raise BusinessRuleError("Dataset must be READY before an experiment can run.",error_code="DATASET_INVALID")
        prep=None
        if payload.preprocessing_run_id:
            prid=self._parse_prefixed(payload.preprocessing_run_id,"pr_")
            prep=self.session.get(PreprocessingRun,prid)
            if prep is None or prep.dataset_id != dsid: raise ResourceNotFoundError("Preprocessing run",payload.preprocessing_run_id)
            if prep.status != PreprocessingRun.STATUS_COMPLETED: raise BusinessRuleError("Preprocessing run must be COMPLETED.",error_code="INVALID_PREPROCESSING_RUN")
            if not prep.output_file_path or not Path(prep.output_file_path).is_file(): raise ResourceNotFoundError("Preprocessed data",payload.preprocessing_run_id)
        params={"t":10.0,"max_iter":1000,"tol":1e-6,"n_init":10,"vns_init":True,**payload.parameters}
        exp=Experiment(name=payload.name,description=payload.description,dataset_id=dsid,preprocessing_run_id=prep.id if prep else None,algorithm_code=payload.algorithm_code,status=Experiment.STATUS_PENDING,progress_percentage=0)
        cfg=ExperimentConfig(n_clusters=payload.n_clusters,parameters=params,random_state=payload.random_state)
        try:
            self.repo.create(exp,cfg)
            self.session.add(ExperimentStatusLog(experiment_id=exp.id, old_status=None, new_status=Experiment.STATUS_PENDING, message="Experiment created"))
            self._execution_log(exp.id, "Experiment created and accepted for execution.")
            self.session.commit(); self.session.refresh(exp); return exp
        except Exception: self.session.rollback(); raise

    def get(self, experiment_id):
        item=self.repo.get(self.parse_id(experiment_id))
        if item is None: raise ResourceNotFoundError("Experiment",experiment_id)
        return item

    def list(self, dataset_id=None,status=None,page=1,page_size=10,algorithm=None,keyword=None,created_from=None,created_to=None):
        did=self._parse_prefixed(dataset_id,"ds_") if dataset_id else None
        return self.repo.list(did,status,page,page_size,algorithm,keyword,created_from,created_to)

    def update(self, experiment_id, **values):
        item=self.get(experiment_id)
        if item.status not in (Experiment.STATUS_PENDING,Experiment.STATUS_QUEUED):
            raise ResourceConflictError("Only pending experiments can be updated.",error_code="EXPERIMENT_NOT_EDITABLE")
        for k,v in values.items(): setattr(item,k,v)
        self._execution_log(item.id,"Experiment metadata updated.",details={"fields":list(values)})
        self.session.commit(); self.session.refresh(item); return item

    def delete(self, experiment_id):
        item=self.get(experiment_id)
        if item.status in ACTIVE: raise ResourceConflictError("Cannot delete an active experiment.",error_code="EXPERIMENT_ACTIVE")
        # Remove managed artifacts owned by this experiment before cascading metadata.
        artifacts=list(self.session.scalars(select(Artifact).where(Artifact.experiment_id==item.id)).all())
        for artifact in artifacts:
            if self.storage.exists(artifact.file_path): self.storage.delete(artifact.file_path)
        self.session.delete(item); self.session.commit()

    def cancel(self, experiment_id):
        item=self.get(experiment_id)
        if item.status not in (Experiment.STATUS_PENDING,Experiment.STATUS_QUEUED,Experiment.STATUS_RUNNING):
            raise ResourceConflictError("Experiment cannot be cancelled in its current state.",error_code="TASK_CANNOT_BE_CANCELLED")
        self._transition(item,Experiment.STATUS_CANCELLING,"Cancellation requested")
        self.session.commit(); return item

    def progress(self, experiment_id):
        exp=self.get(experiment_id)
        latest=self.session.scalar(select(ExperimentStatusLog).where(ExperimentStatusLog.experiment_id==exp.id).order_by(ExperimentStatusLog.created_at.desc(),ExperimentStatusLog.id.desc()).limit(1))
        cfg=exp.config.parameters if exp.config else {}
        return {"experiment_id":self.public_id(exp.id),"status":exp.status,"progress":exp.progress_percentage,
            "current_initialization":max(0, min(cfg.get("n_init",10), int(round(max(0.0, (exp.progress_percentage or 0) - 5.0) * cfg.get("n_init",10) / 90.0)))),
            "max_initializations":cfg.get("n_init",10),"message":latest.message if latest else None,
            "started_at":exp.started_at,"completed_at":exp.completed_at,"runtime_seconds":exp.runtime_seconds}

    def initializations(self, experiment_id):
        exp=self.get(experiment_id)
        rows=self.session.scalars(select(ExperimentInitialization).where(ExperimentInitialization.experiment_id==exp.id).order_by(ExperimentInitialization.initialization_index)).all()
        return [{"initialization_index":r.initialization_index,"initialization_method":r.initialization_method,
            "objective_value":r.objective_value,"mssc":r.mssc,"iterations":r.iterations,"runtime_seconds":r.runtime_seconds,
            "is_selected":r.is_selected,"result_path":r.result_path,"created_at":r.created_at} for r in rows]

    def execution_logs(self, experiment_id, page=1, page_size=100):
        exp=self.get(experiment_id)
        rows=self.session.scalars(select(ExecutionLog).where(ExecutionLog.experiment_id==exp.id).order_by(ExecutionLog.created_at.desc(),ExecutionLog.id.desc()).offset((page-1)*page_size).limit(page_size)).all()
        return [{"log_id":r.id,"level":r.level,"message":r.message,"details":r.details,"created_at":r.created_at} for r in rows]

    @staticmethod
    def _load_matrix(db, exp):
        if exp.preprocessing_run_id:
            prep=db.get(PreprocessingRun,exp.preprocessing_run_id)
            frame=pd.read_csv(prep.output_file_path)
            prep_config=db.get(PreprocessingConfig,prep.config_id)
            if prep_config and prep_config.target_column in frame.columns: frame=frame.drop(columns=[prep_config.target_column])
        else:
            dataset=db.get(Dataset,exp.dataset_id)
            frame=pd.read_csv(dataset.file_path,encoding=dataset.encoding,sep=dataset.delimiter,header=0 if dataset.has_header else None)
            if not dataset.has_header: frame.columns=[f"feature_{i}" for i in range(frame.shape[1])]
            if dataset.target_column and dataset.target_column in frame.columns: frame=frame.drop(columns=[dataset.target_column])
        non_numeric=[c for c in frame.columns if not pd.api.types.is_numeric_dtype(frame[c])]
        if non_numeric: raise BusinessRuleError(f"Clustering input contains non-numeric features: {non_numeric}.")
        X=frame.to_numpy(dtype=float)
        if not np.isfinite(X).all(): raise BusinessRuleError("Clustering input contains missing or non-finite values.")
        return X

    @staticmethod
    def _register_artifact(db, storage, experiment_id, path, artifact_type):
        path=Path(path).resolve()
        if not storage.exists(path): raise BusinessRuleError("Generated artifact is outside managed storage or missing.")
        exists=db.scalar(select(Artifact.id).where(Artifact.experiment_id==experiment_id,Artifact.file_path==str(path)))
        if exists: return
        db.add(Artifact(experiment_id=experiment_id,artifact_type=artifact_type,file_name=path.name,file_path=str(path),file_format=path.suffix.lstrip(".").lower() or "bin",file_size=path.stat().st_size))

    @staticmethod
    def run_background(experiment_id: int):
        with SessionLocal() as db:
            service=ExperimentService(db); exp=service.repo.get(experiment_id)
            if exp is None or exp.status not in (Experiment.STATUS_PENDING,Experiment.STATUS_QUEUED): return
            service._transition(exp,Experiment.STATUS_RUNNING,"Execution started")
            exp.started_at=datetime.now(timezone.utc); db.commit()
            started=time.perf_counter()
            try:
                X=service._load_matrix(db,exp); cfg=exp.config
                if cfg.n_clusters > len(X): raise ValueError("n_clusters cannot exceed number of samples.")
                params=dict(cfg.parameters)
                output_dir=(settings.storage_path/"experiments"/f"experiment_{exp.id}").resolve(); output_dir.mkdir(parents=True,exist_ok=True)
                def progress(done,total):
                    db.refresh(exp)
                    if exp.status==Experiment.STATUS_CANCELLING: raise _Cancelled()
                    exp.progress_percentage=round(5+90*done/total,2)
                    service._execution_log(exp.id,f"Initialization {done}/{total} completed.",details={"completed_initializations":done,"total_initializations":total})
                    db.commit()
                def on_initialization(index, result, runtime):
                    db.refresh(exp)
                    if exp.status==Experiment.STATUS_CANCELLING: raise _Cancelled()
                    summary={"initialization_index":index,"objective_value":float(result["penalized_objective"]),"mssc":float(result["mssc"]),"iterations":int(result["iterations"]),"runtime_seconds":float(runtime)}
                    result_path=output_dir/f"initialization_{index}.json"; result_path.write_text(json.dumps(summary,ensure_ascii=False),encoding="utf-8")
                    db.add(ExperimentInitialization(experiment_id=exp.id,initialization_index=index,
                        initialization_method="KMEANS++_VNS" if params.get("vns_init",True) else "KMEANS++",
                        objective_value=summary["objective_value"],mssc=summary["mssc"],iterations=summary["iterations"],runtime_seconds=summary["runtime_seconds"],result_path=str(result_path)))
                    service._register_artifact(db,service.storage,exp.id,result_path,"INITIALIZATION_RESULT")
                    db.commit()
                result=ip_dca(X,n_clusters=cfg.n_clusters,random_state=cfg.random_state,progress_callback=progress,initialization_callback=on_initialization,**params)
                db.refresh(exp)
                if exp.status==Experiment.STATUS_CANCELLING: raise _Cancelled()
                labels_path=output_dir/"labels.npy"; memberships_path=output_dir/"memberships.npy"; history_path=output_dir/"objective_history.json"; centers_path=output_dir/"cluster_centers.json"
                np.save(labels_path,result["labels"]); np.save(memberships_path,result["memberships"])
                history_path.write_text(json.dumps(result["objective_history"]),encoding="utf-8")
                centers_path.write_text(json.dumps(np.asarray(result["centers"]).tolist()),encoding="utf-8")
                db.add(ExperimentResult(experiment_id=exp.id,actual_cluster_count=int(len(np.unique(result["labels"]))),iterations=int(result["iterations"]),mssc=float(result["mssc"]),hard_mssc=float(result["hard_mssc"]),penalty=float(result["penalty"]),normalized_penalty=float(result["normalized_penalty"]),penalized_objective=float(result["penalized_objective"]),rho=float(result["rho"]),rho_reduction_steps=int(result["rho_reduction_steps"]),objective_history_path=str(history_path),labels_path=str(labels_path),memberships_path=str(memberships_path),centers_data=np.asarray(result["centers"]).tolist()))
                rows=db.scalars(select(ExperimentInitialization).where(ExperimentInitialization.experiment_id==exp.id)).all()
                if rows:
                    selected=min(rows,key=lambda r:(r.objective_value if r.objective_value is not None else float("inf"),r.initialization_index))
                    selected.is_selected=True
                for path,kind in [(labels_path,"LABELS"),(memberships_path,"MEMBERSHIPS"),(history_path,"OBJECTIVE_HISTORY"),(centers_path,"CLUSTER_CENTERS")]:
                    service._register_artifact(db,service.storage,exp.id,path,kind)
                service._transition(exp,Experiment.STATUS_COMPLETED,"Execution completed")
                exp.progress_percentage=100; exp.completed_at=datetime.now(timezone.utc); exp.runtime_seconds=time.perf_counter()-started
                service._execution_log(exp.id,"Best initialization selected.",details={"selected_initialization":selected.initialization_index if rows else None,"penalized_objective":float(result["penalized_objective"])})
                db.commit()
            except _Cancelled:
                db.rollback(); exp=db.get(Experiment,experiment_id)
                if exp:
                    service._transition(exp,Experiment.STATUS_CANCELLED,"Execution cancelled")
                    exp.completed_at=datetime.now(timezone.utc); exp.runtime_seconds=time.perf_counter()-started; db.commit()
            except Exception as exc:
                db.rollback(); exp=db.get(Experiment,experiment_id)
                if exp:
                    service._transition(exp,Experiment.STATUS_FAILED,"Execution failed")
                    exp.error_message=str(exc); exp.completed_at=datetime.now(timezone.utc); exp.runtime_seconds=time.perf_counter()-started
                    service._execution_log(exp.id,str(exc),level="ERROR")
                    db.commit()

    def _visualization_context(self, experiment_id):
        """Load the exact feature matrix and labels used by an experiment."""
        exp = self.get(experiment_id)

        if exp.status != Experiment.STATUS_COMPLETED or exp.result is None:
            raise ResourceConflictError(
                "Visualization is only available for completed experiments.",
                error_code="EXPERIMENT_NOT_COMPLETED",
            )

        result = exp.result
        labels_path = Path(result.labels_path) if result.labels_path else None

        if labels_path is None or not labels_path.is_file():
            raise ResourceNotFoundError(
                "Experiment labels",
                self.public_id(exp.id),
            )

        labels = np.load(labels_path, allow_pickle=False).reshape(-1)

        if exp.preprocessing_run_id:
            prep = self.session.get(
                PreprocessingRun,
                exp.preprocessing_run_id,
            )

            if (
                prep is None
                or not prep.output_file_path
                or not Path(prep.output_file_path).is_file()
            ):
                raise ResourceNotFoundError(
                    "Preprocessed data",
                    f"pr_{exp.preprocessing_run_id}",
                )

            frame = pd.read_csv(prep.output_file_path)
            prep_config = self.session.get(
                PreprocessingConfig,
                prep.config_id,
            )

            if (
                prep_config
                and prep_config.target_column
                and prep_config.target_column in frame.columns
            ):
                frame = frame.drop(
                    columns=[prep_config.target_column]
                )

            feature_space = "PREPROCESSED"

        else:
            dataset = self.session.get(Dataset, exp.dataset_id)

            if dataset is None or not dataset.file_path:
                raise ResourceNotFoundError(
                    "Dataset",
                    f"ds_{exp.dataset_id}",
                )

            frame = pd.read_csv(
                dataset.file_path,
                encoding=dataset.encoding,
                sep=dataset.delimiter,
                header=0 if dataset.has_header else None,
            )

            if not dataset.has_header:
                frame.columns = [
                    f"feature_{i}"
                    for i in range(frame.shape[1])
                ]

            if (
                dataset.target_column
                and dataset.target_column in frame.columns
            ):
                frame = frame.drop(
                    columns=[dataset.target_column]
                )

            feature_space = "ORIGINAL"

        if frame.empty or frame.shape[1] == 0:
            raise BusinessRuleError(
                "No clustering features are available."
            )

        non_numeric = [
            column
            for column in frame.columns
            if not pd.api.types.is_numeric_dtype(frame[column])
        ]

        if non_numeric:
            raise BusinessRuleError(
                "Clustering input contains non-numeric features: "
                f"{non_numeric}."
            )

        X = frame.to_numpy(dtype=float)

        if not np.isfinite(X).all():
            raise BusinessRuleError(
                "Clustering input contains missing or non-finite values."
            )

        if len(labels) != len(X):
            raise BusinessRuleError(
                "The number of cluster labels does not match "
                "the number of dataset records."
            )

        return {
            "experiment": exp,
            "X": X,
            "labels": labels.astype(int),
            "feature_names": [str(column) for column in frame.columns],
            "feature_space": feature_space,
        }

    def centroid_profile(self, experiment_id):
        """Calculate the mean feature values for every cluster."""
        context = self._visualization_context(experiment_id)

        X = context["X"]
        labels = context["labels"]
        feature_names = context["feature_names"]

        clusters = []

        for cluster_label in sorted(np.unique(labels).tolist()):
            mask = labels == cluster_label
            cluster_data = X[mask]
            means = np.mean(cluster_data, axis=0)

            clusters.append({
                "cluster_label": int(cluster_label),
                "sample_count": int(np.sum(mask)),
                "features": {
                    feature_names[i]: float(means[i])
                    for i in range(len(feature_names))
                },
            })

        return {
            "experiment_id": self.public_id(context["experiment"].id),
            "feature_space": context["feature_space"],
            "feature_names": feature_names,
            "clusters": clusters,
        }

    def cluster_sizes(self, experiment_id):
        """Return cluster counts and percentages."""
        context = self._visualization_context(experiment_id)

        labels = context["labels"]
        total = len(labels)
        clusters = []

        for cluster_label in sorted(np.unique(labels).tolist()):
            count = int(np.sum(labels == cluster_label))

            clusters.append({
                "cluster_label": int(cluster_label),
                "sample_count": count,
                "percentage": round(count * 100.0 / total, 2)
                if total else 0.0,
            })

        return {
            "experiment_id": self.public_id(context["experiment"].id),
            "total_samples": total,
            "clusters": clusters,
        }

    def projection(
        self,
        experiment_id,
        dimensions=2,
        sample_size=5000,
        random_state=42,
    ):
        """Generate a PCA projection without modifying clustering results."""
        from sklearn.decomposition import PCA

        if dimensions not in (2, 3):
            raise BusinessRuleError(
                "Projection dimensions must be 2 or 3."
            )

        if sample_size < 1:
            raise BusinessRuleError(
                "sample_size must be greater than zero."
            )

        context = self._visualization_context(experiment_id)

        X = context["X"]
        labels = context["labels"]

        if X.shape[0] < dimensions or X.shape[1] < dimensions:
            raise BusinessRuleError(
                "The dataset does not have enough samples or features "
                f"for a {dimensions}D PCA projection."
            )

        pca = PCA(
            n_components=dimensions,
            random_state=random_state,
        )
        projected = pca.fit_transform(X)

        total = len(X)
        output_size = min(sample_size, total)

        if output_size < total:
            preserved = sample_indices_preserving_clusters(
                labels,
                output_size,
                random_state,
            )
            if preserved is not None:
                selected_indices = np.sort(preserved)
            else:
                rng = np.random.default_rng(random_state)
                selected_indices = np.sort(
                    rng.choice(
                        total,
                        size=output_size,
                        replace=False,
                    )
                )
        else:
            selected_indices = np.arange(total)

        points = []

        for index in selected_indices:
            coordinates = projected[index]

            point = {
                "row_index": int(index),
                "cluster": int(labels[index]),
                "x": float(coordinates[0]),
                "y": float(coordinates[1]),
            }

            if dimensions == 3:
                point["z"] = float(coordinates[2])

            points.append(point)

        centers = []

        for cluster_label in sorted(np.unique(labels).tolist()):
            cluster_data = X[labels == cluster_label]
            center = np.mean(cluster_data, axis=0).reshape(1, -1)
            center_coordinates = pca.transform(center)[0]

            item = {
                "cluster_label": int(cluster_label),
                "x": float(center_coordinates[0]),
                "y": float(center_coordinates[1]),
            }

            if dimensions == 3:
                item["z"] = float(center_coordinates[2])

            centers.append(item)

        return {
            "experiment_id": self.public_id(context["experiment"].id),
            "method": "PCA",
            "dimensions": dimensions,
            "feature_space": context["feature_space"],
            "total_samples": total,
            "returned_samples": len(points),
            "explained_variance_ratio": [
                float(value)
                for value in pca.explained_variance_ratio_
            ],
            "points": points,
            "centers": centers,
        }

    def assignments(
        self,
        experiment_id,
        page=1,
        page_size=50,
        cluster_label=None,
    ):
        """Return paginated cluster assignments without customer PII."""
        if page < 1:
            raise BusinessRuleError(
                "page must be greater than or equal to 1."
            )

        if page_size < 1 or page_size > 500:
            raise BusinessRuleError(
                "page_size must be between 1 and 500."
            )

        context = self._visualization_context(experiment_id)

        exp = context["experiment"]
        labels = context["labels"]
        result = exp.result

        memberships = None
        memberships_path = (
            Path(result.memberships_path)
            if result.memberships_path
            else None
        )

        if memberships_path and memberships_path.is_file():
            loaded = np.load(
                memberships_path,
                allow_pickle=False,
            )

            if loaded.ndim == 2:
                # ip_dca returns memberships U with shape (c, n); also tolerate (n, c).
                if loaded.shape[1] == len(labels) and loaded.shape[0] != len(labels):
                    memberships = loaded.T
                elif loaded.shape[0] == len(labels) and loaded.shape[1] != len(labels):
                    memberships = loaded
                elif loaded.shape[1] == len(labels):
                    memberships = loaded.T

        indices = np.arange(len(labels))

        if cluster_label is not None:
            indices = indices[labels == int(cluster_label)]

        total_items = len(indices)
        start = (page - 1) * page_size
        selected_indices = indices[start:start + page_size]

        rows = []

        for index in selected_indices:
            row = {
                "record_number": int(index) + 1,
                "row_index": int(index),
                "cluster_label": int(labels[index]),
                "membership": None,
                "confidence": None,
            }

            if memberships is not None:
                membership = memberships[index]
                row["membership"] = [
                    float(value) for value in membership
                ]
                row["confidence"] = float(np.max(membership))

            rows.append(row)

        return {
            "experiment_id": self.public_id(exp.id),
            "data": rows,
            "pagination": {
                "page": page,
                "page_size": page_size,
                "total_items": total_items,
                "total_pages": (
                    (total_items + page_size - 1) // page_size
                    if total_items else 0
                ),
            },
            "filters": {
                "cluster_label": cluster_label,
            },
        }
    def result(self, experiment_id):
        exp=self.get(experiment_id)
        if exp.status != Experiment.STATUS_COMPLETED or exp.result is None: raise ResourceConflictError("Experiment result is not available.",error_code="RESULT_NOT_FOUND")
        r=exp.result
        cluster_sizes = None
        if r.labels_path and Path(r.labels_path).is_file():
            try:
                lbls = np.load(r.labels_path, allow_pickle=False).reshape(-1)
                uniq, cnts = np.unique(lbls, return_counts=True)
                cluster_sizes = {str(int(k)): int(v) for k, v in zip(uniq, cnts)}
            except Exception:
                cluster_sizes = None
        return {
            "experiment_id":self.public_id(exp.id),
            "actual_cluster_count":r.actual_cluster_count,
            "iterations":r.iterations,
            "mssc":r.mssc,
            "soft_mssc":r.mssc,
            "hard_mssc":r.hard_mssc,
            "penalty":r.penalty,
            "normalized_penalty":r.normalized_penalty,
            "penalized_objective":r.penalized_objective,
            "rho":r.rho,
            "rho_reduction_steps":r.rho_reduction_steps,
            "centers":r.centers_data,
            "cluster_sizes":cluster_sizes,
            "runtime_seconds":exp.runtime_seconds,
        }

    def compare(self, experiment_ids, metrics):
        experiments=[self.get(eid) for eid in experiment_ids]
        rows=[]; dataset_ids=set()
        for exp in experiments:
            if exp.status != Experiment.STATUS_COMPLETED or exp.result is None: raise ResourceConflictError(f"Experiment {self.public_id(exp.id)} has no completed result.",error_code="EXPERIMENT_NOT_COMPLETED")
            dataset_ids.add(exp.dataset_id); result=exp.result
            values={"MSSC":result.mssc,"RUNTIME":exp.runtime_seconds,"PENALIZED_OBJECTIVE":result.penalized_objective,"HARD_MSSC":result.hard_mssc}
            unavailable=[]
            labels=np.load(result.labels_path) if result.labels_path and Path(result.labels_path).is_file() else None
            if labels is not None and ("SILHOUETTE" in metrics or "DAVIES_BOULDIN" in metrics):
                try:
                    X=self._load_matrix(self.session,exp)
                    seed = int(exp.config.random_state if exp.config and exp.config.random_state is not None else 42)
                    _, dbi, sil, _ = score_clustering(
                        X,
                        labels,
                        None,
                        random_state=seed,
                        sample_limit=METRIC_SAMPLE_LIMIT,
                    )
                    if sil is not None:
                        values["SILHOUETTE"] = sil
                    elif "SILHOUETTE" in metrics:
                        unavailable.append("SILHOUETTE")
                    if dbi is not None:
                        values["DAVIES_BOULDIN"] = dbi
                    elif "DAVIES_BOULDIN" in metrics:
                        unavailable.append("DAVIES_BOULDIN")
                except Exception: unavailable.extend([m for m in ("SILHOUETTE","DAVIES_BOULDIN") if m in metrics])
            else: unavailable.extend([m for m in ("SILHOUETTE","DAVIES_BOULDIN") if m in metrics])
            row={"experiment_id":self.public_id(exp.id),"algorithm":exp.algorithm_code,"dataset_id":f"ds_{exp.dataset_id}","n_clusters":result.actual_cluster_count,"metrics":{m:values.get(m) for m in metrics},"unavailable_metrics":sorted(set(unavailable))}
            rows.append(row)
        return {"experiments":rows,"dataset_comparison":{"same_dataset":len(dataset_ids)==1,"dataset_ids":[f"ds_{i}" for i in sorted(dataset_ids)],"warning":None if len(dataset_ids)==1 else "Experiments use different datasets; metric comparisons may not be directly comparable."}}

    @staticmethod
    def export_background(experiment_id: int, export_format: str, include: list[str]):
        with SessionLocal() as db:
            service=ExperimentService(db); exp=service.get(experiment_id)
            if exp.status != Experiment.STATUS_COMPLETED or exp.result is None: return
            result=exp.result; output_dir=(settings.storage_path/"experiments"/f"experiment_{exp.id}"/"exports").resolve(); output_dir.mkdir(parents=True,exist_ok=True)
            payload={"experiment_id":service.public_id(exp.id),"dataset_id":f"ds_{exp.dataset_id}","algorithm_code":exp.algorithm_code}
            if "CONFIGURATION" in include: payload["configuration"]={"n_clusters":exp.config.n_clusters,"parameters":exp.config.parameters,"random_state":exp.config.random_state}
            if "METRICS" in include: payload["metrics"]={"mssc":result.mssc,"hard_mssc":result.hard_mssc,"penalty":result.penalty,"normalized_penalty":result.normalized_penalty,"penalized_objective":result.penalized_objective,"iterations":result.iterations,"runtime_seconds":exp.runtime_seconds}
            if "CLUSTER_CENTERS" in include: payload["cluster_centers"]=result.centers_data
            if "CLUSTER_LABELS" in include and result.labels_path and Path(result.labels_path).is_file(): payload["cluster_labels"]=np.load(result.labels_path).tolist()
            path=output_dir/f"experiment_{exp.id}_export.{export_format.lower()}"
            if export_format.upper()=="JSON": path.write_text(json.dumps(payload,ensure_ascii=False,indent=2),encoding="utf-8")
            elif export_format.upper()=="CSV":
                with path.open("w",newline="",encoding="utf-8-sig") as f:
                    writer=csv.writer(f); writer.writerow(["section","key","value"])
                    for section,values in payload.items():
                        if isinstance(values,list):
                            for index,value in enumerate(values): writer.writerow([section,index,json.dumps(value,ensure_ascii=False)])
                        elif isinstance(values,dict):
                            for key,value in values.items(): writer.writerow([section,key,json.dumps(value,ensure_ascii=False)])
                        else: writer.writerow(["experiment",section,values])
            else: raise ValueError("Unsupported export format")
            service._register_artifact(db,service.storage,exp.id,path,"EXPORT_REPORT")
            service._execution_log(exp.id,"Experiment results exported.",details={"format":export_format,"file_name":path.name})
            db.commit()

class _Cancelled(Exception): pass

