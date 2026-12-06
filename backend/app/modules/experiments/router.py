from math import ceil
from typing import Annotated
from datetime import datetime
from uuid import uuid4

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    Query,
    status,
)
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.modules.experiments.models import Experiment
from app.modules.experiments.schemas import (
    ExperimentCreate,
    ExperimentUpdate,
    ExperimentCompareRequest,
    ExperimentExportRequest,
)
from app.modules.experiments.service import ExperimentService
from app.modules.cluster_analysis.schemas import ClusterAnalysisRequest
from app.modules.cluster_analysis.service import ClusterAnalysisService
from app.shared.dependencies.common import get_database


router = APIRouter(
    prefix="/experiments",
    tags=["Experiments"],
)


def get_service(db: Session = Depends(get_database)):
    return ExperimentService(db)


ServiceDep = Annotated[
    ExperimentService,
    Depends(get_service),
]

# ============================================================
# CLUSTER PROFILES: GET
# ============================================================

@router.get("/{experiment_id}/cluster-profiles")
def get_cluster_profiles(
    experiment_id: str,
    db: Session = Depends(get_database),
):
    service = ClusterAnalysisService(db)

    return {
        "success": True,
        "data": service.get_profiles(experiment_id),
    }



def data(item: Experiment):
    cfg = item.config

    return {
        "experiment_id": f"exp_{item.id}",
        "name": item.name,
        "description": item.description,
        "dataset_id": f"ds_{item.dataset_id}",
        "preprocessing_run_id": (
            f"pr_{item.preprocessing_run_id}"
            if item.preprocessing_run_id
            else None
        ),
        "algorithm": item.algorithm_code,
        "algorithm_code": item.algorithm_code,
        "status": item.status,
        "progress": item.progress_percentage,
        "started_at": item.started_at,
        "completed_at": item.completed_at,
        "runtime_seconds": item.runtime_seconds,
        "error_message": item.error_message,
        "configuration": (
            {
                "n_clusters": cfg.n_clusters,
                **(cfg.parameters or {}),
                "random_state": cfg.random_state,
            }
            if cfg else None
        ),
        "config": (
            {
                "n_clusters": cfg.n_clusters,
                "parameters": cfg.parameters,
                "random_state": cfg.random_state,
            }
            if cfg else None
        ),
        "created_at": item.created_at,
    }


# ============================================================
# CREATE EXPERIMENT
# ============================================================

@router.post("", status_code=status.HTTP_202_ACCEPTED)
def create_experiment(
    payload: ExperimentCreate,
    background_tasks: BackgroundTasks,
    service: ServiceDep,
):
    item = service.create(payload)

    background_tasks.add_task(
        ExperimentService.run_background,
        item.id,
    )

    return {
        "success": True,
        "message": "Experiment accepted for execution.",
        "data": data(item),
    }


# ============================================================
# LIST EXPERIMENTS
# ============================================================

@router.get("")
def list_experiments(
    service: ServiceDep,
    dataset_id: str | None = None,
    experiment_status: str | None = Query(
        default=None,
        alias="status",
    ),
    algorithm: str | None = None,
    keyword: str | None = None,
    created_from: datetime | None = None,
    created_to: datetime | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
):
    items, total = service.list(
        dataset_id,
        experiment_status,
        page,
        page_size,
        algorithm,
        keyword,
        created_from,
        created_to,
    )

    return {
        "success": True,
        "data": [data(item) for item in items],
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total_items": total,
            "total_pages": (
                ceil(total / page_size) if total else 0
            ),
        },
    }


# ============================================================
# COMPARE EXPERIMENTS
# ============================================================

@router.post("/compare")
def compare_experiments(
    payload: ExperimentCompareRequest,
    service: ServiceDep,
):
    return {
        "success": True,
        "data": service.compare(
            payload.experiment_ids,
            [metric.upper() for metric in payload.metrics],
        ),
    }


# ============================================================
# EXPERIMENT DETAIL
# ============================================================

@router.get("/{experiment_id}")
def get_experiment(
    experiment_id: str,
    service: ServiceDep,
):
    return {
        "success": True,
        "data": data(service.get(experiment_id)),
    }


# ============================================================
# EXPERIMENT PROGRESS
# ============================================================

@router.get("/{experiment_id}/progress")
def get_progress(
    experiment_id: str,
    service: ServiceDep,
):
    return {
        "success": True,
        "data": service.progress(experiment_id),
    }


# ============================================================
# INITIALIZATIONS
# ============================================================

@router.get("/{experiment_id}/initializations")
def get_initializations(
    experiment_id: str,
    service: ServiceDep,
):
    return {
        "success": True,
        "data": service.initializations(experiment_id),
    }


# ============================================================
# EXECUTION LOGS
# ============================================================

@router.get("/{experiment_id}/execution-logs")
def get_execution_logs(
    experiment_id: str,
    service: ServiceDep,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=100, ge=1, le=500),
):
    return {
        "success": True,
        "data": service.execution_logs(
            experiment_id,
            page,
            page_size,
        ),
    }


# ============================================================
# VISUALIZATION: CENTROID PROFILE
# ============================================================

@router.get("/{experiment_id}/visualizations/centroid-profile")
def get_centroid_profile(
    experiment_id: str,
    service: ServiceDep,
):
    return {
        "success": True,
        "data": service.centroid_profile(experiment_id),
    }


# ============================================================
# VISUALIZATION: CLUSTER SIZES
# ============================================================

@router.get("/{experiment_id}/visualizations/cluster-sizes")
def get_cluster_sizes(
    experiment_id: str,
    service: ServiceDep,
):
    return {
        "success": True,
        "data": service.cluster_sizes(experiment_id),
    }


# ============================================================
# VISUALIZATION: PCA PROJECTION
# ============================================================

@router.get("/{experiment_id}/visualizations/projection")
def get_experiment_projection(
    experiment_id: str,
    service: ServiceDep,
    dimensions: int = Query(default=2, ge=2, le=3),
    sample_size: int = Query(default=5000, ge=1, le=100000),
    random_state: int = Query(default=42),
):
    return {
        "success": True,
        "data": service.projection(
            experiment_id=experiment_id,
            dimensions=dimensions,
            sample_size=sample_size,
            random_state=random_state,
        ),
    }


# ============================================================
# CUSTOMER CLUSTER ASSIGNMENTS
# ============================================================

@router.get("/{experiment_id}/assignments")
def get_experiment_assignments(
    experiment_id: str,
    service: ServiceDep,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=500),
    cluster_label: int | None = Query(default=None, ge=0),
):
    return {
        "success": True,
        **service.assignments(
            experiment_id=experiment_id,
            page=page,
            page_size=page_size,
            cluster_label=cluster_label,
        ),
    }


# ============================================================
# CLUSTER PROFILES: GENERATE
# ============================================================

@router.post("/{experiment_id}/cluster-profiles")
def generate_cluster_profiles(
    experiment_id: str,
    db: Session = Depends(get_database),
    payload: ClusterAnalysisRequest | None = None,
):
    service = ClusterAnalysisService(db)

    return {
        "success": True,
        "data": service.generate_profiles(
            experiment_id,
            payload.features if payload else None,
            payload.aggregation_methods if payload else None,
        ),
    }


# ============================================================
# CLUSTER PROFILE: INTERPRET
# ============================================================

@router.post("/{experiment_id}/cluster-profiles/{cluster_label}/interpret")
def interpret_cluster_profile(
    experiment_id: str,
    cluster_label: int,
    db: Session = Depends(get_database),
):
    service = ClusterAnalysisService(db)

    return {
        "success": True,
        "data": service.get_interpretation(
            experiment_id,
            cluster_label,
        ),
    }


# ============================================================
# CLUSTER PROFILE: RECOMMEND
# ============================================================

@router.post("/{experiment_id}/cluster-profiles/{cluster_label}/recommend")
def recommend_for_cluster(
    experiment_id: str,
    cluster_label: int,
    db: Session = Depends(get_database),
):
    service = ClusterAnalysisService(db)

    # Validate that the requested cluster exists.
    service.get_profile(experiment_id, cluster_label)

    result = service.get_recommendations(experiment_id)

    return {
        "success": True,
        "data": {
            "experiment_id": result["experiment_id"],
            "cluster_label": cluster_label,
            "recommendations": [
                item
                for item in result["recommendations"]
                if item["cluster_label"] == cluster_label
            ],
            "limitations": result["limitations"],
        },
    }

# ============================================================
# EXPERIMENT RESULTS
# ============================================================

@router.get("/{experiment_id}/results")
def get_results(
    experiment_id: str,
    service: ServiceDep,
):
    return {
        "success": True,
        "data": service.result(experiment_id),
    }


# ============================================================
# EXPORT RESULTS
# ============================================================

@router.post(
    "/{experiment_id}/exports",
    status_code=status.HTTP_202_ACCEPTED,
)
def export_results(
    experiment_id: str,
    payload: ExperimentExportRequest,
    background_tasks: BackgroundTasks,
    service: ServiceDep,
):
    item = service.get(experiment_id)

    if (
        item.status != Experiment.STATUS_COMPLETED
        or item.result is None
    ):
        from app.core.exceptions import ResourceConflictError

        raise ResourceConflictError(
            "Only completed experiments can be exported.",
            error_code="EXPERIMENT_NOT_COMPLETED",
        )

    export_id = (
        f"art_export_{item.id}_{uuid4().hex[:12]}"
    )

    background_tasks.add_task(
        ExperimentService.export_background,
        item.id,
        payload.format,
        payload.include,
    )

    return {
        "success": True,
        "data": {
            "export_id": export_id,
            "status": "PENDING",
            "supported_formats": ["CSV", "JSON"],
        },
    }


# ============================================================
# CANCEL EXPERIMENT
# ============================================================

@router.post("/{experiment_id}/cancel")
def cancel_experiment(
    experiment_id: str,
    service: ServiceDep,
):
    item = service.cancel(experiment_id)

    return {
        "success": True,
        "message": "Cancellation request accepted",
        "data": data(item),
    }


# ============================================================
# UPDATE EXPERIMENT
# ============================================================

@router.patch("/{experiment_id}")
def update_experiment(
    experiment_id: str,
    payload: ExperimentUpdate,
    service: ServiceDep,
):
    item = service.update(
        experiment_id,
        **payload.model_dump(exclude_unset=True),
    )

    return {
        "success": True,
        "data": data(item),
    }


# ============================================================
# DELETE EXPERIMENT
# ============================================================

@router.delete(
    "/{experiment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_experiment(
    experiment_id: str,
    service: ServiceDep,
):
    service.delete(experiment_id)
    return Response(status_code=204)


