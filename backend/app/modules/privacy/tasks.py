"""Background execution entry points for privacy operations."""
from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.modules.privacy.models import AnonymizationRun
from app.modules.privacy.service import PrivacyService


def process_anonymization_task(run_id: int) -> None:
    """Execute one accepted anonymization job using an independent DB session."""
    db: Session = SessionLocal()
    try:
        run = db.get(AnonymizationRun, run_id)
        if run is None or run.status != "PENDING":
            return
        config = run.config or {}
        service = PrivacyService(db)
        service.anonymize(run.dataset_id, config.get("columns", []), run.method,
                          config.get("options", {}), run_id=run.id)
    except Exception:
        db.rollback()
        run = db.get(AnonymizationRun, run_id)
        if run is not None:
            run.status = "FAILED"
            db.commit()
    finally:
        db.close()
