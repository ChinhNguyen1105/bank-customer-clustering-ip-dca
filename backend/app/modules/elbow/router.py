from __future__ import annotations

from math import ceil
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, Query, status
from sqlalchemy.orm import Session

from app.modules.elbow.models import ElbowSearch
from app.modules.elbow.schemas import ElbowSearchCreate, SelectKRequest
from app.modules.elbow.service import ElbowSearchService
from app.shared.dependencies.common import get_database

router = APIRouter(prefix="/elbow-searches", tags=["Elbow Search"])


def get_service(db: Session = Depends(get_database)) -> ElbowSearchService:
    return ElbowSearchService(db)


ServiceDep = Annotated[ElbowSearchService, Depends(get_service)]


@router.post("", status_code=status.HTTP_202_ACCEPTED)
def create_elbow_search(
    payload: ElbowSearchCreate,
    background_tasks: BackgroundTasks,
    service: ServiceDep,
):
    item = service.create(payload)
    background_tasks.add_task(
        ElbowSearchService.run_background,
        item.id,
        t=payload.configuration.t,
        tol=payload.configuration.tol,
    )
    return {
        "success": True,
        "message": "Elbow Search accepted for execution.",
        "data": {
            "elbow_search_id": service.public_id(item.id),
            "status": item.status,
        },
    }


@router.get("")
def list_elbow_searches(
    service: ServiceDep,
    dataset_id: str | None = None,
    search_status: str | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
):
    items, total = service.list(dataset_id, search_status, page, page_size)
    return {
        "success": True,
        "data": [service.serialize(item) for item in items],
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total_items": total,
            "total_pages": ceil(total / page_size) if total else 0,
        },
    }


@router.get("/{search_id}")
def get_elbow_search(search_id: str, service: ServiceDep):
    return {"success": True, "data": service.serialize(service.get(search_id), include_results=True)}


@router.get("/{search_id}/progress")
def get_elbow_search_progress(search_id: str, service: ServiceDep):
    item = service.get(search_id)
    total = len(range(item.min_k, item.max_k + 1, item.step))
    completed = len(item.results)
    progress = 100.0 if item.status == ElbowSearch.STATUS_COMPLETED else item.progress_percentage
    return {
        "success": True,
        "data": {
            "elbow_search_id": service.public_id(item.id),
            "status": item.status,
            "progress": progress,
            "completed_k_values": completed,
            "total_k_values": total,
            "error_message": item.error_message,
        },
    }


@router.post("/{search_id}/cancel")
def cancel_elbow_search(search_id: str, service: ServiceDep):
    return {"success": True, "data": service.serialize(service.cancel(search_id))}


@router.get("/{search_id}/results")
def get_elbow_search_results(search_id: str, service: ServiceDep):
    item = service.get(search_id)
    return {
        "success": True,
        "data": {
            "elbow_search_id": service.public_id(item.id),
            "status": item.status,
            "estimated_k": item.estimated_k,
            "selected_k": item.selected_k,
            "objective_code": item.objective_type,
            "results": [service.serialize_result(row) for row in item.results],
        },
    }


@router.get("/{search_id}/chart")
def get_elbow_chart(search_id: str, service: ServiceDep):
    item = service.get(search_id)
    points = [
        {"k": row.k, "value": row.soft_mssc if row.soft_mssc is not None else row.mssc}
        for row in item.results
    ]
    return {
        "success": True,
        "data": {
            "x_axis": "n_clusters",
            "y_axis": "objective_value",
            "points": points,
            "estimated_k": item.estimated_k,
            "chart_artifact_id": f"art_elbow_{item.id}" if item.chart_path else None,
        },
    }


@router.post("/{search_id}/select-k")
def select_elbow_k(search_id: str, payload: SelectKRequest, service: ServiceDep):
    item = service.select_k(search_id, payload.selected_k)
    return {
        "success": True,
        "data": {
            "elbow_search_id": service.public_id(item.id),
            "estimated_k": item.estimated_k,
            "selected_k": item.selected_k,
        },
    }
