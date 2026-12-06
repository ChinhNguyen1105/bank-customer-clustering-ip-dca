import csv

import numpy as np
import pytest

from app.algorithms.ip_dca import elbow_dca


def test_estimate_elbow_k_finds_elbow():
    cluster_counts = [2, 3, 4, 5, 6]
    objectives = [100, 55, 35, 25, 20]

    result = elbow_dca.estimate_elbow_k(cluster_counts, objectives)

    assert result == 3


def test_estimate_elbow_k_returns_none_for_constant_objectives():
    result = elbow_dca.estimate_elbow_k(
        [2, 3, 4],
        [10.0, 10.0, 10.0],
    )

    assert result is None


def test_estimate_elbow_k_rejects_different_lengths():
    with pytest.raises(ValueError, match="same length"):
        elbow_dca.estimate_elbow_k(
            [2, 3, 4],
            [10.0, 5.0],
        )


def test_estimate_elbow_k_requires_at_least_three_values():
    with pytest.raises(ValueError, match="At least three"):
        elbow_dca.estimate_elbow_k(
            [2, 3],
            [10.0, 5.0],
        )


def test_estimate_elbow_k_rejects_non_finite_objectives():
    with pytest.raises(ValueError, match="finite"):
        elbow_dca.estimate_elbow_k(
            [2, 3, 4],
            [10.0, np.nan, 2.0],
        )


def test_run_elbow_search_returns_results_and_elbow(tmp_path, monkeypatch):
    dataset_path = tmp_path / "dataset.csv"
    dataset_path.write_text("placeholder", encoding="utf-8")

    features = np.array([
        [0.0, 0.0],
        [0.1, 0.1],
        [0.2, 0.2],
        [0.8, 0.8],
        [0.9, 0.9],
        [1.0, 1.0],
    ])

    monkeypatch.setattr(
        elbow_dca,
        "load_csv_file",
        lambda *args, **kwargs: (features, None),
    )

    def fake_ip_dca(X, n_clusters, progress_callback=None, **kwargs):
        if progress_callback:
            progress_callback(1, 1)

        objectives = {
            2: 100.0,
            3: 55.0,
            4: 35.0,
        }

        return {
            "mssc": objectives[n_clusters],
            "soft_mssc": objectives[n_clusters] + 1,
            "hard_mssc": objectives[n_clusters] + 2,
            "penalty": 0.5,
            "normalized_penalty": 0.1,
            "rho": 10.0,
            "rho_reduction_steps": 2,
            "vns_init": True,
            "penalized_objective": objectives[n_clusters] + 5,
            "labels": np.array([0, 0, 1, 1, 1, 0]),
            "iterations": 10,
        }

    monkeypatch.setattr(elbow_dca, "ip_dca", fake_ip_dca)

    results, elbow_k = elbow_dca.run_elbow_search(
        dataset_path,
        min_k=2,
        max_k=4,
        n_init=1,
        sample_size=6,
    )

    assert len(results) == 3
    assert [item["k"] for item in results] == [2, 3, 4]
    assert elbow_k == 3

    for item in results:
        assert item["estimated_elbow_k"] == 3
        assert item["runtime_seconds"] >= 0
        assert item["clusters_found"] == 2


@pytest.mark.parametrize(
    ("min_k", "max_k", "sample_size", "n_init", "message"),
    [
        (1, 4, 6, 1, "min_k must be at least 2"),
        (2, 3, 6, 1, r"max_k must be at least min_k \+ 2"),
        (2, 6, 6, 1, "max_k must be smaller"),
        (2, 4, 3, 1, "sample_size must be at least max_k"),
        (2, 4, 6, 0, "n_init must be positive"),
    ],
)
def test_run_elbow_search_validates_parameters(
    tmp_path,
    monkeypatch,
    min_k,
    max_k,
    sample_size,
    n_init,
    message,
):
    dataset_path = tmp_path / "dataset.csv"
    dataset_path.write_text("placeholder", encoding="utf-8")

    features = np.ones((6, 2))

    monkeypatch.setattr(
        elbow_dca,
        "load_csv_file",
        lambda *args, **kwargs: (features, None),
    )

    with pytest.raises(ValueError, match=message):
        elbow_dca.run_elbow_search(
            dataset_path,
            min_k=min_k,
            max_k=max_k,
            sample_size=sample_size,
            n_init=n_init,
        )


def test_save_results_csv_creates_file(tmp_path):
    output_path = tmp_path / "results" / "elbow.csv"

    results = [
        {"k": 2, "mssc": 100.0},
        {"k": 3, "mssc": 55.0},
    ]

    elbow_dca.save_results_csv(results, output_path)

    assert output_path.exists()

    with output_path.open("r", encoding="utf-8") as file:
        rows = list(csv.DictReader(file))

    assert len(rows) == 2
    assert rows[0]["k"] == "2"
    assert float(rows[1]["mssc"]) == 55.0

