from datetime import datetime, timezone
import numpy as np
from sklearn.metrics import silhouette_score, adjusted_rand_score, davies_bouldin_score
from sqlalchemy.orm import Session
from app.core.exceptions import ResourceNotFoundError, ResourceConflictError
from app.modules.experiments.models import Experiment
from app.modules.evaluation.models import ExperimentMetric
from app.modules.evaluation.data import load_experiment_data, load_labels
from app.algorithms.ip_dca.dca import hard_mssc_objective

METRIC_KEYS = {"SILHOUETTE":"silhouette_score", "ARI":"ari_score", "MSSC":"mssc", "HARD_MSSC":"hard_mssc", "DAVIES_BOULDIN":"davies_bouldin_index"}


def _sample_indices(labels, sample_size, random_state):
    n = len(labels)
    if sample_size is None or sample_size >= n:
        return np.arange(n)
    unique = np.unique(labels)
    if len(unique) > sample_size:
        return None
    rng = np.random.default_rng(random_state)
    # Reserve one observation from every cluster, then fill without replacement.
    chosen = [int(rng.choice(np.flatnonzero(labels == cluster))) for cluster in unique]
    remaining = np.setdiff1d(np.arange(n), np.asarray(chosen, dtype=int))
    extra = rng.choice(remaining, size=sample_size-len(chosen), replace=False)
    return np.concatenate([np.asarray(chosen, dtype=int), extra.astype(int)])


class EvaluationService:
    def __init__(self, session: Session): self.session = session

    def _experiment(self, experiment_id):
        raw = str(experiment_id).removeprefix("exp_")
        if not raw.isdigit() or int(raw) < 1: raise ResourceNotFoundError("Experiment", experiment_id)
        exp = self.session.get(Experiment, int(raw))
        if exp is None: raise ResourceNotFoundError("Experiment", experiment_id)
        return exp

    def evaluate(self, experiment_id, request):
        exp = self._experiment(experiment_id)
        X, feature_names, y_true, default_target = load_experiment_data(self.session, exp)
        labels = load_labels(exp)
        if len(labels) != len(X): raise ResourceConflictError("Stored labels do not match the experiment input sample count.", error_code="RESULT_SHAPE_MISMATCH")
        target = request.target_column or default_target
        if request.target_column:
            # Reloaded frame's target is the only valid ground-truth source.
            if y_true is None or target != default_target:
                raise ResourceConflictError("The requested ground-truth target column is unavailable for this experiment.", error_code="TARGET_LABELS_NOT_FOUND")
        idx = _sample_indices(labels, request.sample_size, request.random_state)
        output = []
        for code in request.metrics:
            value = None; status = "COMPLETED"; warnings = []; evaluated = len(X)
            try:
                if code in ("SILHOUETTE", "DAVIES_BOULDIN"):
                    if idx is None:
                        status="SKIPPED"; warnings.append("sample_size is smaller than the number of clusters.")
                    else:
                        xs, ys = X[idx], labels[idx]; evaluated=len(idx)
                        k=len(np.unique(ys))
                        if k < 2 or k >= len(ys):
                            status="SKIPPED"; warnings.append("Metric requires 2 <= number of clusters < number of evaluated samples.")
                        elif code == "SILHOUETTE": value=float(silhouette_score(xs, ys))
                        else: value=float(davies_bouldin_score(xs, ys))
                elif code == "ARI":
                    if y_true is None:
                        status="UNAVAILABLE"; warnings.append("Ground-truth labels are not available; ARI was not computed.")
                    else:
                        value=float(adjusted_rand_score(y_true, labels))
                elif code == "MSSC":
                    value=float(exp.result.mssc) if exp.result.mssc is not None else None
                    if value is None: status="UNAVAILABLE"; warnings.append("Soft MSSC is not stored for this experiment.")
                elif code == "HARD_MSSC":
                    value=float(hard_mssc_objective(X, labels))
                if value is not None and not np.isfinite(value):
                    value=None; status="UNAVAILABLE"; warnings.append("Metric returned a non-finite value.")
            except (ValueError, FloatingPointError) as exc:
                status="UNAVAILABLE"; warnings.append(str(exc))
            row = self.session.query(ExperimentMetric).filter_by(experiment_id=exp.id, metric_code=code).one_or_none()
            if row is None:
                row=ExperimentMetric(experiment_id=exp.id, metric_code=code, metric_value=value, status=status, evaluated_samples=evaluated, details={"warnings":warnings,"target_column":target if code=="ARI" else None})
                self.session.add(row)
            else:
                row.metric_value=value; row.status=status; row.evaluated_samples=evaluated
                row.details={"warnings":warnings,"target_column":target if code=="ARI" else None}; row.created_at=datetime.now(timezone.utc).replace(tzinfo=None)
            output.append({"metric_code":code,"value":value,"status":status,"evaluated_samples":evaluated,"warnings":warnings})
        self.session.commit()
        return self._report_data(exp, output)

    def report(self, experiment_id):
        exp=self._experiment(experiment_id)
        if exp.status != Experiment.STATUS_COMPLETED or exp.result is None:
            raise ResourceConflictError("Evaluation report requires a completed experiment.", error_code="RESULT_NOT_FOUND")
        rows=self.session.query(ExperimentMetric).filter_by(experiment_id=exp.id).order_by(ExperimentMetric.metric_code).all()
        if not rows: raise ResourceNotFoundError("Evaluation report", experiment_id)
        details=[{"metric_code":r.metric_code,"value":r.metric_value,"status":r.status,"evaluated_samples":r.evaluated_samples,"warnings":(r.details or {}).get("warnings",[])} for r in rows]
        return self._report_data(exp,details)

    @staticmethod
    def _report_data(exp, details):
        metrics={key:None for key in METRIC_KEYS.values()}
        metrics.update({METRIC_KEYS[d["metric_code"]]:d["value"] for d in details})
        warnings=[w for d in details for w in d["warnings"]]
        return {"experiment_id":f"exp_{exp.id}","metrics":metrics,"metric_details":details,
                "runtime_seconds":exp.runtime_seconds,"iterations":exp.result.iterations,
                "n_clusters":exp.result.actual_cluster_count,"evaluated_samples":max([d["evaluated_samples"] or 0 for d in details],default=0),"warnings":warnings}
