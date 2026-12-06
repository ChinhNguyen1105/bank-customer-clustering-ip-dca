from typing import Annotated
from fastapi import APIRouter, BackgroundTasks, Depends, Query
from sqlalchemy.orm import Session
from app.shared.dependencies.common import get_database
from app.modules.privacy.schemas import PrivacyValidationRequest, AnonymizeRequest, RetentionPolicyRequest
from app.modules.privacy.service import PrivacyService
from app.modules.privacy.tasks import process_anonymization_task

router = APIRouter(tags=["Data Privacy"])

def service(db: Session = Depends(get_database)):
    return PrivacyService(db)

ServiceDep = Annotated[PrivacyService, Depends(service)]

@router.post("/datasets/{dataset_id}/privacy/validate-features")
def validate_features(dataset_id: int, payload: PrivacyValidationRequest, svc: ServiceDep):
    return {"success": True, "data": svc.validate_features(dataset_id, payload.features, payload.rules)}

@router.post("/datasets/{dataset_id}/privacy/anonymize", status_code=202)
def anonymize_dataset(dataset_id: int, payload: AnonymizeRequest, background_tasks: BackgroundTasks, svc: ServiceDep):
    result = svc.enqueue_anonymization(dataset_id, payload.columns, payload.method, payload.options)
    background_tasks.add_task(process_anonymization_task, result["run_id"])
    return {"success": True, "data": result}

@router.get("/privacy/retention-policy")
def get_retention_policy(svc: ServiceDep):
    return {"success": True, "data": svc.get_policy()}

@router.put("/privacy/retention-policy")
def update_retention_policy(payload: RetentionPolicyRequest, svc: ServiceDep):
    return {"success": True, "data": svc.update_policy(payload)}

@router.get("/privacy/audits")
def list_privacy_audits(svc: ServiceDep, action: str | None = None, entity_type: str | None = None,
                        entity_id: int | None = None, page: int = Query(1, ge=1),
                        page_size: int = Query(20, ge=1, le=100)):
    return {"success": True, "data": svc.audits(action, entity_type, entity_id, page, page_size)}

@router.post("/privacy/retention-policy/apply")
def apply_retention_policy(svc: ServiceDep):
    return {"success": True, "data": svc.apply_retention()}
