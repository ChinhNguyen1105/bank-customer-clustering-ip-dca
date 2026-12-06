from __future__ import annotations

import hashlib
import re
import uuid
from datetime import datetime, timedelta
from pathlib import Path

import pandas as pd
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import BusinessRuleError, ResourceNotFoundError
from app.modules.artifacts.models import Artifact
from app.modules.datasets.models import Dataset, DatasetColumn
from app.modules.experiments.models import Experiment
from app.modules.privacy.models import (
    AnonymizationRun, DataRetentionPolicy, PrivacyAssessment, PrivacyAudit,
)
from app.storage.local_storage import LocalStorage

DIRECT_IDENTIFIER_PATTERNS = (
    r"(^|_)(customer_?id|client_?id|account_?id|national_?id|passport|ssn|email|phone|mobile|address)(_|$)",
)
SENSITIVE_PATTERNS = (r"(^|_)(religion|ethnicity|political|health|biometric)(_|$)",)
ACTIVE_EXPERIMENT_STATUSES = ("PENDING", "QUEUED", "RUNNING", "CANCELLING")


class PrivacyService:
    def __init__(self, db: Session):
        self.db = db
        self.storage = LocalStorage()

    def _dataset(self, dataset_id: int) -> Dataset:
        row = self.db.get(Dataset, dataset_id)
        if row is None or row.deleted_at is not None or row.status == Dataset.STATUS_DELETED:
            raise ResourceNotFoundError(message="Dataset not found.")
        return row

    def validate_features(self, dataset_id: int, features: list[str], rules: dict | None = None):
        dataset = self._dataset(dataset_id)
        rules = rules or {}
        known = {c.column_name: c for c in self.db.scalars(
            select(DatasetColumn).where(DatasetColumn.dataset_id == dataset_id)
        ).all()}
        results, detected, warnings = [], [], []
        if len(set(features)) != len(features):
            raise BusinessRuleError("Feature names must be unique.")
        for name in features:
            if name not in known:
                raise BusinessRuleError(f"Feature '{name}' does not exist in the dataset.")
            col = known[name]
            normalized = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")
            direct = bool(col.is_identifier) or (
                rules.get("check_direct_identifiers", True)
                and any(re.search(pattern, normalized) for pattern in DIRECT_IDENTIFIER_PATTERNS)
            )
            sensitive = rules.get("check_sensitive_attributes", True) and any(
                re.search(pattern, normalized) for pattern in SENSITIVE_PATTERNS
            )
            classification = "DIRECT_IDENTIFIER" if direct else (
                "SENSITIVE_ATTRIBUTE" if sensitive else "NON_DIRECT_IDENTIFIER"
            )
            allowed = not direct and not sensitive
            recommendation = ("EXCLUDE_OR_ANONYMIZE" if direct else
                              "REVIEW_AND_JUSTIFY" if sensitive else "REVIEW_BUSINESS_PURPOSE")
            results.append({"feature_name": name, "classification": classification,
                            "is_allowed": allowed, "recommendation": recommendation})
            if not allowed:
                detected.append(name)
                warnings.append(
                    f"Feature '{name}' is flagged by configured metadata/name rules; verify with the data owner."
                )
        status = "WARNING" if detected else "PASSED"
        assessment = PrivacyAssessment(dataset_id=dataset_id, detected_features=detected,
                                        warnings=warnings, validation_status=status)
        self.db.add(assessment)
        self._audit("VALIDATE_FEATURES", "DATASET", dataset_id, "COMPLETED",
                    {"feature_count": len(features), "flagged_count": len(detected)})
        self.db.commit()
        self.db.refresh(assessment)
        return {"dataset_id": dataset.id, "assessment_id": assessment.id,
                "validation_status": status, "results": results, "warnings": warnings}

    def enqueue_anonymization(self, dataset_id: int, columns: list[str], method: str, options: dict | None = None):
        """Validate and persist a pending anonymization job for background execution."""
        dataset = self._dataset(dataset_id)
        method = method.upper()
        if method not in {"MASK", "HASH", "DROP"}:
            raise BusinessRuleError("Unsupported anonymization method.")
        if not columns or len(set(columns)) != len(columns):
            raise BusinessRuleError("Anonymization columns must be non-empty and unique.")
        if not self.storage.exists(dataset.file_path):
            raise ResourceNotFoundError(message="Dataset file is unavailable in managed storage.")
        try:
            header = pd.read_csv(dataset.file_path, delimiter=dataset.delimiter,
                                 encoding=dataset.encoding, nrows=0)
        except Exception as exc:
            raise BusinessRuleError("Dataset could not be read as CSV for anonymization.") from exc
        missing = [column for column in columns if column not in header.columns]
        if missing:
            raise BusinessRuleError(f"Unknown anonymization columns: {', '.join(missing)}")
        if method == "DROP" and len(columns) == len(header.columns):
            raise BusinessRuleError("Anonymization cannot remove every dataset column.")
        run = AnonymizationRun(dataset_id=dataset_id, method=method,
            config={"columns": columns, "options": {"preserve_original": True}},
            input_file_path=str(Path(dataset.file_path).resolve()),
            output_file_path=None, status="PENDING")
        self.db.add(run)
        self.db.flush()
        self._audit("ANONYMIZE_DATASET", "DATASET", dataset_id, "ACCEPTED",
                    {"run_id": run.id, "method": method, "columns": columns})
        self.db.commit()
        self.db.refresh(run)
        return {"dataset_id": dataset_id, "run_id": run.id, "status": "PENDING",
                "message": "Anonymization task has been accepted"}

    def anonymize(self, dataset_id: int, columns: list[str], method: str, options: dict | None = None, run_id: int | None = None):
        dataset = self._dataset(dataset_id)
        options = options or {}
        method = method.upper()
        if method not in {"MASK", "HASH", "DROP"}:
            raise BusinessRuleError("Unsupported anonymization method.")
        if not columns or len(set(columns)) != len(columns):
            raise BusinessRuleError("Anonymization columns must be non-empty and unique.")
        if not self.storage.exists(dataset.file_path):
            raise ResourceNotFoundError(message="Dataset file is unavailable in managed storage.")
        source = Path(dataset.file_path).resolve()
        try:
            frame = pd.read_csv(source, delimiter=dataset.delimiter, encoding=dataset.encoding)
        except Exception as exc:
            raise BusinessRuleError("Dataset could not be read as CSV for anonymization.") from exc
        missing = [column for column in columns if column not in frame.columns]
        if missing:
            raise BusinessRuleError(f"Unknown anonymization columns: {', '.join(missing)}")
        if method == "DROP" and len(columns) == len(frame.columns):
            raise BusinessRuleError("Anonymization cannot remove every dataset column.")
        for column in columns:
            if method == "DROP":
                frame = frame.drop(columns=[column])
            elif method == "HASH":
                frame[column] = frame[column].astype("string").map(
                    lambda value: hashlib.sha256(value.encode("utf-8")).hexdigest()
                    if pd.notna(value) else value
                )
            else:
                frame[column] = frame[column].map(self._mask_value)

        output_dir = self.storage.root / "anonymized"
        output_dir.mkdir(parents=True, exist_ok=True)
        output_path = output_dir / f"dataset_{dataset_id}_{uuid.uuid4().hex}.csv"
        if run_id is not None:
            run = self.db.get(AnonymizationRun, run_id)
            if run is None or run.dataset_id != dataset_id or run.status != "PENDING":
                raise ResourceNotFoundError(message="Pending anonymization run not found.")
            run.status = "PROCESSING"
        else:
            run = AnonymizationRun(dataset_id=dataset_id, method=method,
                config={"columns": columns, "options": {"preserve_original": True}},
                input_file_path=str(source), output_file_path=None, status="PROCESSING")
            self.db.add(run)
        try:
            self.db.flush()
            frame.to_csv(output_path, index=False, encoding="utf-8")
            # Read-after-write validation ensures a usable derived CSV.
            verified = pd.read_csv(output_path, encoding="utf-8")
            if list(verified.columns) != list(frame.columns) or len(verified) != len(frame):
                raise BusinessRuleError("Anonymized output validation failed.")
            run.output_file_path = str(output_path)
            run.status = "COMPLETED"
            derived_values = dict(
                name=f"{dataset.name} (anonymized)", original_file_name=output_path.name,
                file_path=str(output_path), file_format="csv", file_size=output_path.stat().st_size,
                description=f"Anonymized derivative of dataset {dataset_id}; run {run.id}",
                delimiter=",", encoding="utf-8", row_count=len(verified),
                column_count=len(verified.columns), has_header=True, has_target=dataset.has_target,
                target_column=dataset.target_column if dataset.target_column in verified.columns else None,
                status=Dataset.STATUS_READY,
            )
            # The production schema uses BIGINT AUTO_INCREMENT; SQLite does not
            # auto-increment a plain BIGINT primary key, so provide a test-safe id.
            if self.db.bind is not None and self.db.bind.dialect.name == "sqlite":
                derived_values["id"] = (self.db.scalar(select(Dataset.id).order_by(Dataset.id.desc()).limit(1)) or 0) + 1
            derived = Dataset(**derived_values)
            self.db.add(derived)
            self.db.flush()
            source_columns = {c.column_name: c for c in self.db.scalars(
                select(DatasetColumn).where(DatasetColumn.dataset_id == dataset_id)
            ).all()}
            for column in verified.columns:
                original = source_columns.get(column)
                column_values = dict(
                    dataset_id=derived.id, column_name=column,
                    original_data_type=str(verified[column].dtype),
                    detected_data_type=str(verified[column].dtype),
                    is_identifier=False if column in columns else bool(original.is_identifier) if original else False,
                    is_target=bool(original.is_target) if original else False,
                    is_selected=bool(original.is_selected) if original else True,
                    missing_count=int(verified[column].isna().sum()),
                    unique_count=int(verified[column].nunique(dropna=True)),
                )
                # Let the database allocate a fresh primary key for every
                # derived column. Computing MAX(id) inside this loop is unsafe
                # when autoflush is disabled: pending rows are invisible to the
                # next MAX(id) query and receive the same ID.
                self.db.add(DatasetColumn(**column_values))
            self._audit("ANONYMIZE_DATASET", "DATASET", dataset_id, "COMPLETED",
                        {"run_id": run.id, "derived_dataset_id": derived.id,
                         "method": method, "columns": columns})
            self.db.commit()
            self.db.refresh(derived)
            return {"dataset_id": dataset_id, "derived_dataset_id": derived.id,
                    "run_id": run.id, "status": "COMPLETED", "method": method,
                    "output_file": output_path.name}
        except Exception:
            self.db.rollback()
            output_path.unlink(missing_ok=True)
            raise

    @staticmethod
    def _mask_value(value):
        if pd.isna(value):
            return value
        value = str(value)
        if "@" in value:
            local, domain = value.split("@", 1)
            return (local[:1] + "***@" + domain) if local else "***@" + domain
        if len(value) <= 2:
            return "*" * len(value)
        return value[:1] + "*" * (len(value) - 2) + value[-1:]

    def get_policy(self):
        policy = self.db.scalar(select(DataRetentionPolicy).where(
            DataRetentionPolicy.is_active.is_(True)
        ).order_by(DataRetentionPolicy.id.desc()))
        if policy is None:
            return {"retention_days": 365, "auto_delete": False,
                    "anonymize_on_export": True, "configured": False}
        return {"policy_id": policy.id, "retention_days": policy.retention_period_days,
                "auto_delete": policy.auto_delete, "apply_to_datasets": policy.apply_to_datasets,
                "apply_to_experiments": policy.apply_to_experiments,
                "anonymize_on_export": True, "configured": True}

    def update_policy(self, data):
        if data.retention_days <= 0:
            raise BusinessRuleError("Retention period must be greater than zero.")
        policy = self.db.scalar(select(DataRetentionPolicy).where(
            DataRetentionPolicy.is_active.is_(True)
        ).order_by(DataRetentionPolicy.id.desc()))
        if policy is None:
            policy = DataRetentionPolicy(name="Default retention policy",
                                         retention_period_days=data.retention_days)
            self.db.add(policy)
            self.db.flush()
        policy.retention_period_days = data.retention_days
        policy.auto_delete = data.auto_delete
        policy.apply_to_datasets = True
        policy.apply_to_experiments = True
        policy.updated_at = datetime.now()
        self._audit("UPDATE_RETENTION_POLICY", "RETENTION_POLICY", policy.id or 0,
                    "COMPLETED", {"retention_days": data.retention_days,
                                  "auto_delete": data.auto_delete})
        self.db.commit()
        self.db.refresh(policy)
        return self.get_policy()

    def audits(self, action=None, entity_type=None, entity_id=None, page=1, page_size=20):
        stmt = select(PrivacyAudit)
        if action:
            stmt = stmt.where(PrivacyAudit.action == action.upper())
        if entity_type:
            stmt = stmt.where(PrivacyAudit.entity_type == entity_type.upper())
        if entity_id is not None:
            stmt = stmt.where(PrivacyAudit.entity_id == entity_id)
        rows = self.db.scalars(stmt.order_by(PrivacyAudit.created_at.desc(),
            PrivacyAudit.id.desc()).offset((page - 1) * page_size).limit(page_size)).all()
        return [{"audit_id": row.id, "action": row.action, "entity_type": row.entity_type,
                 "entity_id": row.entity_id, "status": row.status,
                 "created_at": row.created_at.isoformat() if row.created_at else None}
                for row in rows]

    def apply_retention(self):
        policy = self.db.scalar(select(DataRetentionPolicy).where(
            DataRetentionPolicy.is_active.is_(True), DataRetentionPolicy.auto_delete.is_(True)
        ).order_by(DataRetentionPolicy.id.desc()))
        if not policy:
            return {"deleted": 0, "skipped": 0,
                    "message": "No active automatic deletion policy."}
        cutoff = datetime.now() - timedelta(days=policy.retention_period_days)
        datasets = self.db.scalars(select(Dataset).where(
            Dataset.created_at < cutoff, Dataset.deleted_at.is_(None),
            Dataset.status != Dataset.STATUS_DELETED
        )).all() if policy.apply_to_datasets else []
        deleted = skipped = 0
        try:
            for dataset in datasets:
                active = self.db.scalar(select(Experiment.id).where(
                    Experiment.dataset_id == dataset.id,
                    Experiment.status.in_(ACTIVE_EXPERIMENT_STATUSES)
                ).limit(1))
                if active:
                    skipped += 1
                    continue
                # Never delete shared/foreign-owner artifacts here; only dataset-owned artifacts.
                artifacts = self.db.scalars(select(Artifact).where(
                    Artifact.dataset_id == dataset.id
                )).all()
                for artifact in artifacts:
                    self.storage.delete(artifact.file_path)
                    self.db.delete(artifact)
                self.storage.delete(dataset.file_path)
                dataset.status = Dataset.STATUS_DELETED
                dataset.deleted_at = datetime.now()
                self._audit("RETENTION_DELETE_DATASET", "DATASET", dataset.id,
                            "COMPLETED", {"cutoff": cutoff.isoformat()})
                deleted += 1
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return {"deleted": deleted, "skipped": skipped, "cutoff": cutoff.isoformat()}

    def _audit(self, action, entity_type, entity_id, status, details):
        self.db.add(PrivacyAudit(action=action, entity_type=entity_type,
            entity_id=entity_id, status=status, details=details))
