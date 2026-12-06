from pathlib import Path
import numpy as np
import pandas as pd
from sqlalchemy.orm import Session
from app.core.exceptions import ResourceNotFoundError, ResourceConflictError
from app.modules.datasets.models import Dataset
from app.modules.experiments.models import Experiment
from app.modules.preprocessing.models import PreprocessingRun, PreprocessingConfig


def load_experiment_data(session: Session, experiment: Experiment):
    """Load the exact feature matrix used by the experiment and optional true labels."""
    if experiment.preprocessing_run_id:
        run = session.get(PreprocessingRun, experiment.preprocessing_run_id)
        if run is None or not run.output_file_path or not Path(run.output_file_path).is_file():
            raise ResourceNotFoundError("Preprocessed data", experiment.preprocessing_run_id)
        frame = pd.read_csv(run.output_file_path)
        config = session.get(PreprocessingConfig, run.config_id)
        target = config.target_column if config else None
        # ExperimentService.run_background feeds every output column except
        # the configured target into IP-DCA. Reuse that exact feature order.
        feature_names = [c for c in frame.columns if c != target]
    else:
        dataset = session.get(Dataset, experiment.dataset_id)
        if dataset is None or not Path(dataset.file_path).is_file():
            raise ResourceNotFoundError("Dataset file", experiment.dataset_id)
        frame = pd.read_csv(dataset.file_path, encoding=dataset.encoding, sep=dataset.delimiter,
                            header=0 if dataset.has_header else None)
        if not dataset.has_header:
            frame.columns = [f"feature_{i}" for i in range(frame.shape[1])]
        target = dataset.target_column
        feature_names = [c for c in frame.columns if c != target]
    if target not in frame.columns:
        target = None
    X_frame = frame[feature_names].copy()
    try:
        X = X_frame.to_numpy(dtype=float)
    except (TypeError, ValueError) as exc:
        raise ResourceConflictError("Experiment input features are not numeric. Run preprocessing with categorical encoding.", error_code="NON_NUMERIC_FEATURES") from exc
    if X.ndim != 2 or X.shape[0] == 0 or X.shape[1] == 0 or not np.isfinite(X).all():
        raise ResourceConflictError("Experiment input contains empty or non-finite feature values.", error_code="INVALID_EXPERIMENT_DATA")
    y_true = frame[target].to_numpy() if target else None
    return X, feature_names, y_true, target


def load_labels(experiment: Experiment):
    result = experiment.result
    if experiment.status != Experiment.STATUS_COMPLETED or result is None:
        raise ResourceConflictError("Evaluation and visualization require a completed experiment.", error_code="RESULT_NOT_FOUND")
    if not result.labels_path or not Path(result.labels_path).is_file():
        raise ResourceNotFoundError("Experiment labels", experiment.id)
    labels = np.load(result.labels_path, allow_pickle=False)
    if labels.ndim != 1:
        raise ResourceConflictError("Stored cluster labels have an invalid shape.", error_code="INVALID_EXPERIMENT_RESULT")
    return labels
