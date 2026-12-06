from typing import Annotated

from fastapi import APIRouter, Depends, Query
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.shared.dependencies.common import get_database
from app.modules.cluster_analysis.schemas import (
    ClusterAnalysisExportRequest, ClusterAnalysisRequest,
)
from app.modules.cluster_analysis.service import ClusterAnalysisService

router = APIRouter(
    prefix="/experiments/{experiment_id}/cluster-analysis",
    tags=["Cluster Analysis"],
)


def get_service(db: Session = Depends(get_database)):
    return ClusterAnalysisService(db)


ServiceDep = Annotated[ClusterAnalysisService, Depends(get_service)]


@router.post("/profiles")
def generate_profiles(experiment_id: str, payload: ClusterAnalysisRequest, service: ServiceDep):
    return {"success": True, "data": service.generate_profiles(
        experiment_id, payload.features, payload.aggregation_methods,
    )}


@router.get("/profiles")
def get_profiles(experiment_id: str, service: ServiceDep):
    return {"success": True, "data": service.get_profiles(experiment_id)}


@router.get("/profiles/{cluster_label}")
def get_profile(experiment_id: str, cluster_label: int, service: ServiceDep):
    return {"success": True, "data": service.get_profile(experiment_id, cluster_label)}


@router.get("/interpretations/{cluster_label}")
def get_interpretation(experiment_id: str, cluster_label: int, service: ServiceDep):
    return {"success": True, "data": service.get_interpretation(experiment_id, cluster_label)}


@router.get("/recommendations")
def get_recommendations(experiment_id: str, service: ServiceDep):
    return {"success": True, "data": service.get_recommendations(experiment_id)}


@router.post("/export")
def export_report(
    experiment_id: str,
    payload: ClusterAnalysisExportRequest,
    service: ServiceDep,
):
    result = service.export_report(experiment_id, payload.format)
    return FileResponse(
        path=result["path"],
        media_type=result["media_type"],
        filename=result["filename"],
    )
