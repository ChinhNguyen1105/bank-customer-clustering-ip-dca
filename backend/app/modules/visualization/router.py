from typing import Annotated
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.shared.dependencies.common import get_database
from app.modules.visualization.service import VisualizationService

router=APIRouter(prefix="/experiments/{experiment_id}",tags=["Visualization"])
def get_service(db: Session=Depends(get_database)): return VisualizationService(db)
ServiceDep=Annotated[VisualizationService,Depends(get_service)]

@router.get("/visualizations/clusters")
def clusters(experiment_id: str, service: ServiceDep, method: str="PCA", dimensions: int=Query(2,ge=2,le=3), sample_size: int=Query(5000,ge=2), random_state: int=42):
    return {"success":True,"data":service.clusters(experiment_id,method,dimensions,sample_size,random_state)}

@router.get("/visualizations/pca")
def pca(experiment_id: str, service: ServiceDep, dimensions: int=Query(2,ge=2,le=3), sample_size: int=Query(5000,ge=2), random_state: int=42):
    return {"success":True,"data":service.pca(experiment_id,dimensions,sample_size,random_state)}

@router.get("/visualizations/distribution")
def distribution(experiment_id: str, service: ServiceDep):
    return {"success":True,"data":service.distribution(experiment_id)}

@router.get("/visualizations/label-comparison")
def label_comparison(experiment_id: str, service: ServiceDep, target_column: str|None=None):
    return {"success":True,"data":service.label_comparison(experiment_id,target_column)}

@router.get("/cluster-centers")
def cluster_centers(experiment_id: str, service: ServiceDep):
    return {"success":True,"data":service.cluster_centers(experiment_id)}
