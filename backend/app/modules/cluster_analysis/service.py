from __future__ import annotations

import csv
import io
import json
import math
from pathlib import Path
from statistics import mean
from datetime import datetime, timezone

import numpy as np
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.core.exceptions import (
    BusinessRuleError, ResourceConflictError, ResourceNotFoundError,
)
from app.modules.cluster_analysis.models import ClusterProfile, ClusterProfileFeature
from app.modules.datasets.models import Dataset
from app.modules.evaluation.data import load_experiment_data, load_labels
from app.modules.experiments.models import Experiment
from app.modules.preprocessing.models import PreprocessingRun
from app.modules.artifacts.registration import register_managed_artifact


class ClusterAnalysisService:
    """Builds descriptive, reproducible profiles from an experiment's actual inputs."""

    METHODS = {"MEAN", "MEDIAN", "MIN", "MAX", "STD"}

    def __init__(self, session: Session):
        self.session = session

    @staticmethod
    def parse_experiment_id(value: str | int) -> int:
        raw = str(value).strip()
        if raw.startswith("exp_"):
            raw = raw[4:]
        if not raw.isdigit() or int(raw) < 1:
            raise ResourceNotFoundError("Experiment", value)
        return int(raw)

    def _load(self, experiment_id):
        exp_id = self.parse_experiment_id(experiment_id)
        experiment = self.session.get(Experiment, exp_id)
        if experiment is None:
            raise ResourceNotFoundError("Experiment", experiment_id)
        if experiment.status != Experiment.STATUS_COMPLETED or experiment.result is None:
            raise ResourceConflictError(
                "Cluster analysis requires a completed experiment with results.",
                error_code="RESULT_NOT_FOUND",
            )
        X, feature_names, _, _ = load_experiment_data(self.session, experiment)
        labels = load_labels(experiment)
        if len(labels) != len(X):
            raise ResourceConflictError(
                "Stored labels do not match the experiment input sample count.",
                error_code="RESULT_SHAPE_MISMATCH",
            )
        if not np.issubdtype(np.asarray(labels).dtype, np.number):
            raise ResourceConflictError("Cluster labels must be numeric.", error_code="INVALID_CLUSTER_LABELS")
        labels = np.asarray(labels, dtype=int)
        if X.shape[0] == 0 or X.shape[1] == 0 or not np.isfinite(X).all():
            raise ResourceConflictError("Experiment feature matrix is empty or non-finite.", error_code="INVALID_EXPERIMENT_DATA")
        return experiment, np.asarray(X, dtype=float), list(feature_names), labels

    @staticmethod
    def _json_number(value):
        value = float(value)
        return value if math.isfinite(value) else None

    def generate_profiles(self, experiment_id, features=None, aggregation_methods=None):
        experiment, X, feature_names, labels = self._load(experiment_id)
        selected = list(feature_names) if features is None else list(features)
        missing = [name for name in selected if name not in feature_names]
        if missing:
            raise BusinessRuleError(
                "Requested features are not part of the experiment feature set.",
                error_code="INVALID_ANALYSIS_FEATURES",
                details={"unknown_features": missing, "available_features": feature_names},
            )
        if not selected:
            raise BusinessRuleError("At least one feature is required.", error_code="INVALID_ANALYSIS_FEATURES")
        methods = {str(x).upper() for x in (aggregation_methods or self.METHODS)}
        if not methods or not methods.issubset(self.METHODS):
            raise BusinessRuleError("Unsupported aggregation method.", error_code="INVALID_AGGREGATION_METHOD")
        if "MEAN" not in methods:
            raise BusinessRuleError(
                "MEAN is required because cluster interpretation compares cluster means with the dataset mean.",
                error_code="MEAN_REQUIRED_FOR_INTERPRETATION",
            )

        positions = [feature_names.index(name) for name in selected]
        matrix = X[:, positions]
        total = len(labels)
        global_stats = {
            name: {
                "mean": float(np.mean(matrix[:, j])),
                "std": float(np.std(matrix[:, j], ddof=0)),
            }
            for j, name in enumerate(selected)
        }

        # Re-generation is deterministic and replaces the previous snapshot atomically.
        existing = self.session.query(ClusterProfile).filter_by(experiment_id=experiment.id).all()
        for item in existing:
            self.session.delete(item)
        self.session.flush()

        profiles = []
        for cluster_label in sorted(int(v) for v in np.unique(labels)):
            mask = labels == cluster_label
            cluster_values = matrix[mask]
            count = int(mask.sum())
            profile = ClusterProfile(
                experiment_id=experiment.id,
                cluster_label=cluster_label,
                sample_count=count,
                percentage=round(count * 100.0 / total, 4),
                profile_summary=f"{count} samples ({count * 100.0 / total:.2f}% of the experiment).",
            )
            self.session.add(profile)
            self.session.flush()

            feature_rows = []
            for j, feature_name in enumerate(selected):
                values = cluster_values[:, j]
                stats = {
                    "mean": self._json_number(np.mean(values)),
                    "median": self._json_number(np.median(values)),
                    "min": self._json_number(np.min(values)),
                    "max": self._json_number(np.max(values)),
                    "std": self._json_number(np.std(values, ddof=0)),
                }
                row = ClusterProfileFeature(
                    cluster_profile_id=profile.id,
                    feature_name=feature_name,
                    mean_value=stats["mean"] if "MEAN" in methods else None,
                    median_value=stats["median"] if "MEDIAN" in methods else None,
                    min_value=stats["min"] if "MIN" in methods else None,
                    max_value=stats["max"] if "MAX" in methods else None,
                    std_deviation=stats["std"] if "STD" in methods else None,
                    statistics={
                        "computed_methods": sorted(methods),
                        "global_mean": global_stats[feature_name]["mean"],
                        "global_std": global_stats[feature_name]["std"],
                        "coordinate_space": "preprocessed" if experiment.preprocessing_run_id else "dataset_features",
                    },
                )
                self.session.add(row)
                feature_rows.append(row)
            profiles.append((profile, feature_rows))

        try:
            self.session.commit()
        except Exception:
            self.session.rollback()
            raise
        return self._serialize_profiles(experiment, profiles, selected)

    def _profiles(self, experiment_id):
        exp_id = self.parse_experiment_id(experiment_id)
        experiment = self.session.get(Experiment, exp_id)
        if experiment is None:
            raise ResourceNotFoundError("Experiment", experiment_id)
        if experiment.status != Experiment.STATUS_COMPLETED or experiment.result is None:
            raise ResourceConflictError(
                "Cluster analysis requires a completed experiment with results.",
                error_code="RESULT_NOT_FOUND",
            )
        rows = (
            self.session.query(ClusterProfile)
            .options(selectinload(ClusterProfile.features))
            .filter(ClusterProfile.experiment_id == experiment.id)
            .order_by(ClusterProfile.cluster_label)
            .all()
        )
        if not rows:
            raise ResourceNotFoundError(
                "Cluster profiles", experiment_id,
                message="Cluster profiles have not been generated for this experiment.",
            )
        return experiment, rows

    def _serialize_profiles(self, experiment, profile_pairs, feature_names):
        return {
            "experiment_id": f"exp_{experiment.id}",
            "coordinate_space": "preprocessed" if experiment.preprocessing_run_id else "dataset_features",
            "features": feature_names,
            "total_samples": sum(p.sample_count for p, _ in profile_pairs),
            "profiles": [
                {
                    "cluster_label": p.cluster_label,
                    "sample_count": p.sample_count,
                    "percentage": p.percentage,
                    "profile_summary": p.profile_summary,
                    "feature_statistics": [self._serialize_feature(f) for f in rows],
                }
                for p, rows in profile_pairs
            ],
        }

    @staticmethod
    def _serialize_feature(row):
        return {
            "feature_name": row.feature_name,
            "mean": row.mean_value,
            "median": row.median_value,
            "min": row.min_value,
            "max": row.max_value,
            "standard_deviation": row.std_deviation,
            "statistics": row.statistics or {},
        }

    def get_profiles(self, experiment_id):
        experiment, rows = self._profiles(experiment_id)
        return {
            "experiment_id": f"exp_{experiment.id}",
            "coordinate_space": "preprocessed" if experiment.preprocessing_run_id else "dataset_features",
            "total_samples": sum(profile.sample_count for profile in rows),
            "features": sorted({f.feature_name for p in rows for f in p.features}),
            "profiles": [
                {
                    "cluster_label": p.cluster_label,
                    "sample_count": p.sample_count,
                    "percentage": p.percentage,
                    "profile_summary": p.profile_summary,
                    "feature_statistics": [self._serialize_feature(f) for f in p.features],
                }
                for p in rows
            ],
        }

    def get_profile(self, experiment_id, cluster_label):
        result = self.get_profiles(experiment_id)
        for profile in result["profiles"]:
            if profile["cluster_label"] == cluster_label:
                return {**result, "profile": profile}
        raise ResourceNotFoundError("Cluster profile", cluster_label)

    def _interpret(self, profile, all_profiles):
        global_by_feature = {}
        for candidate in all_profiles:
            for item in candidate["feature_statistics"]:
                meta = item.get("statistics") or {}
                if meta.get("global_mean") is not None:
                    global_by_feature[item["feature_name"]] = meta

        scored = []
        for item in profile["feature_statistics"]:
            name = item["feature_name"]
            meta = global_by_feature.get(name, {})
            cluster_mean = item.get("mean")
            global_mean = meta.get("global_mean")
            global_std = meta.get("global_std") or 0.0
            if cluster_mean is None or global_mean is None:
                continue
            delta = cluster_mean - global_mean
            effect = delta / global_std if global_std > 1e-12 else 0.0
            if effect >= 0.5:
                direction = "higher"
                phrase = "cao hơn"
            elif effect <= -0.5:
                direction = "lower"
                phrase = "thấp hơn"
            else:
                direction = "similar"
                phrase = "xấp xỉ"
            scored.append({
                "feature_name": name,
                "cluster_mean": cluster_mean,
                "dataset_mean": global_mean,
                "difference_in_standard_deviations": round(effect, 4),
                "comparison": direction,
                "statement": f"{name}: trung bình cụm {phrase} trung bình toàn bộ dữ liệu (z={effect:.2f}).",
            })
        scored.sort(key=lambda x: abs(x["difference_in_standard_deviations"]), reverse=True)
        characteristics = [x["statement"] for x in scored[:5]]
        if not characteristics:
            characteristics = ["Chưa có đủ thống kê để xác định đặc điểm nổi bật."]
        return {
            "cluster_label": profile["cluster_label"],
            "title": f"Cụm {profile['cluster_label']}",
            "summary": f"Cụm gồm {profile['sample_count']} mẫu, chiếm {profile['percentage']:.2f}% dữ liệu.",
            "characteristics": characteristics,
            "supporting_statistics": scored[:5],
            "interpretation_basis": "So sánh trung bình từng feature trong cụm với trung bình toàn bộ tập dữ liệu; ngưỡng |z-score| >= 0.5.",
        }

    def get_interpretation(self, experiment_id, cluster_label):
        result = self.get_profiles(experiment_id)
        target = next((p for p in result["profiles"] if p["cluster_label"] == cluster_label), None)
        if target is None:
            raise ResourceNotFoundError("Cluster profile", cluster_label)
        return {
            "experiment_id": result["experiment_id"],
            "coordinate_space": result["coordinate_space"],
            **self._interpret(target, result["profiles"]),
        }

    @staticmethod
    def _recommendation_for(feature_name, comparison):
        key = feature_name.casefold()
        if any(token in key for token in ("frequency", "transaction", "activity", "visit", "engagement")):
            return "Xem xét thử nghiệm chương trình chăm sóc hoặc tương tác phù hợp với mức hoạt động quan sát được; đánh giá hiệu quả bằng chỉ số tổng hợp."
        if any(token in key for token in ("product", "service", "category", "count", "number")):
            return "Nghiên cứu nhu cầu theo nhóm sản phẩm/dịch vụ và thử nghiệm gói sản phẩm phù hợp; không suy diễn nhu cầu cá nhân từ một feature."
        if any(token in key for token in ("tenure", "relationship", "duration")):
            return "Đánh giá trải nghiệm duy trì quan hệ theo nhóm và kiểm chứng bằng dữ liệu theo thời gian trước khi triển khai chương trình giữ chân."
        return "Ưu tiên khảo sát sâu feature này ở cấp độ tổng hợp và thử nghiệm thông điệp/chương trình phù hợp; xác minh bằng dữ liệu bổ sung trước khi áp dụng."

    def get_recommendations(self, experiment_id):
        result = self.get_profiles(experiment_id)
        recommendations = []
        for profile in result["profiles"]:
            interpretation = self._interpret(profile, result["profiles"])
            for stat in interpretation["supporting_statistics"][:3]:
                if stat["comparison"] == "similar":
                    continue
                recommendations.append({
                    "cluster_label": profile["cluster_label"],
                    "feature_name": stat["feature_name"],
                    "observed_pattern": stat["comparison"],
                    "evidence": stat,
                    "recommendation": self._recommendation_for(stat["feature_name"], stat["comparison"]),
                    "scope": "Aggregate decision support only; not an automated customer-level decision.",
                })
        return {
            "experiment_id": result["experiment_id"],
            "recommendations": recommendations,
            "limitations": [
                "Recommendations are hypotheses for aggregate business analysis and require validation.",
                "No creditworthiness, repayment capacity, income, or sensitive customer attribute is inferred.",
            ],
        }

    def export_report(self, experiment_id, file_format="json"):
        profiles = self.get_profiles(experiment_id)
        interpretations = [
            self.get_interpretation(experiment_id, p["cluster_label"])
            for p in profiles["profiles"]
        ]
        recommendations = self.get_recommendations(experiment_id)
        report = {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "methodology": {
                "coordinate_space": profiles["coordinate_space"],
                "features": profiles["features"],
                "statistics": ["mean", "median", "min", "max", "population standard deviation"],
                "interpretation_rule": "Cluster mean compared with dataset-wide mean; |z-score| >= 0.5 is highlighted.",
            },
            "profiles": profiles,
            "interpretations": interpretations,
            "recommendations": recommendations,
        }
        directory = (settings.storage_path / "cluster_analysis" / profiles["experiment_id"]).resolve()
        root = settings.storage_path.resolve()
        try:
            directory.relative_to(root)
        except ValueError as exc:
            raise ResourceConflictError("Invalid report storage location.", error_code="INVALID_STORAGE_PATH") from exc
        directory.mkdir(parents=True, exist_ok=True)

        if file_format == "json":
            content = json.dumps(report, ensure_ascii=False, indent=2).encode("utf-8")
            filename = f"cluster-analysis-{profiles['experiment_id']}.json"
            media_type = "application/json"
        elif file_format == "csv":
            buffer = io.StringIO()
            writer = csv.DictWriter(buffer, fieldnames=[
                "cluster_label", "sample_count", "percentage", "feature_name",
                "mean", "median", "min", "max", "standard_deviation",
            ])
            writer.writeheader()
            for profile in profiles["profiles"]:
                for feature in profile["feature_statistics"]:
                    writer.writerow({
                        "cluster_label": profile["cluster_label"],
                        "sample_count": profile["sample_count"],
                        "percentage": profile["percentage"],
                        "feature_name": feature["feature_name"],
                        "mean": feature["mean"],
                        "median": feature["median"],
                        "min": feature["min"],
                        "max": feature["max"],
                        "standard_deviation": feature["standard_deviation"],
                    })
            content = buffer.getvalue().encode("utf-8-sig")
            filename = f"cluster-analysis-{profiles['experiment_id']}.csv"
            media_type = "text/csv"
        else:
            raise BusinessRuleError("Only JSON and CSV report formats are supported.", error_code="UNSUPPORTED_EXPORT_FORMAT")

        path = directory / filename
        path.write_bytes(content)
        experiment = self.session.get(Experiment, self.parse_experiment_id(experiment_id))
        register_managed_artifact(self.session, "experiment", experiment.id, path, "EXPORT_REPORT")
        self.session.commit()
        return {"path": str(path), "filename": filename, "media_type": media_type, "size": len(content)}
