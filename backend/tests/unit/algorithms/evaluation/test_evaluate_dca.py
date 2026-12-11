import numpy as np
import pytest

from app.algorithms import evaluate_dca


def test_resolve_cluster_count_from_true_labels():
    labels = np.array([0, 0, 1, 1, 2])

    result = evaluate_dca.resolve_cluster_count(labels, None)

    assert result == 3


def test_resolve_cluster_count_uses_requested_count():
    result = evaluate_dca.resolve_cluster_count(None, 4)

    assert result == 4


def test_resolve_cluster_count_requires_count_without_labels():
    with pytest.raises(ValueError, match="n_clusters is required"):
        evaluate_dca.resolve_cluster_count(None, None)


def test_sample_indices_preserving_clusters():
    labels = np.array([0, 0, 0, 1, 1, 1, 2, 2, 2])

    indices = evaluate_dca.sample_indices_preserving_clusters(
        labels,
        sample_size=5,
        random_state=42,
    )

    assert len(indices) == 5
    assert len(set(indices)) == 5
    assert set(labels[indices]) == {0, 1, 2}


def test_sample_indices_returns_none_when_clusters_exceed_sample_size():
    labels = np.array([0, 1, 2, 3, 4])

    result = evaluate_dca.sample_indices_preserving_clusters(
        labels,
        sample_size=3,
        random_state=42,
    )

    assert result is None


def test_evaluate_dataset_returns_expected_metrics(monkeypatch, tmp_path):
    features = np.array([
        [0.0, 0.0],
        [0.1, 0.1],
        [0.9, 0.9],
        [1.0, 1.0],
    ])
    true_labels = np.array([0, 0, 1, 1])
    predicted_labels = np.array([0, 0, 1, 1])

    monkeypatch.setattr(
        evaluate_dca,
        "load_csv_file",
        lambda *args, **kwargs: (features, true_labels),
    )

    captured = {}

    def fake_ip_dca(X, **kwargs):
        captured.update(kwargs)
        return {
            "labels": predicted_labels,
            "iterations": 12,
        }

    monkeypatch.setattr(evaluate_dca, "ip_dca", fake_ip_dca)
    monkeypatch.setattr(
        evaluate_dca,
        "silhouette_score",
        lambda X, labels: 0.75,
    )
    monkeypatch.setattr(
        evaluate_dca,
        "adjusted_rand_score",
        lambda actual, predicted: 1.0,
    )

    result = evaluate_dca.evaluate_dataset(
        tmp_path / "sample.csv",
        n_init=3,
        max_iter=100,
        random_state=7,
        vns_init=False,
    )

    assert result["dataset"] == "sample.csv"
    assert result["samples"] == 4
    assert result["features"] == 2
    assert result["clusters"] == 2
    assert result["silhouette"] == 0.75
    assert result["ari"] == 1.0
    assert result["iterations"] == 12
    assert result["runtime_seconds"] >= 0

    assert captured["n_clusters"] == 2
    assert captured["n_init"] == 3
    assert captured["max_iter"] == 100
    assert captured["random_state"] == 7
    assert captured["vns_init"] is False


def test_evaluate_dataset_without_target_uses_requested_cluster_count(
    monkeypatch,
    tmp_path,
):
    features = np.array([
        [0.0, 0.0],
        [0.1, 0.1],
        [0.9, 0.9],
        [1.0, 1.0],
    ])
    predicted_labels = np.array([0, 0, 1, 1])

    monkeypatch.setattr(
        evaluate_dca,
        "load_csv_file",
        lambda *args, **kwargs: (features, None),
    )

    captured = {}

    def fake_ip_dca(X, **kwargs):
        captured.update(kwargs)
        return {
            "labels": predicted_labels,
            "iterations": 5,
        }

    monkeypatch.setattr(evaluate_dca, "ip_dca", fake_ip_dca)
    monkeypatch.setattr(
        evaluate_dca,
        "silhouette_score",
        lambda X, labels: 0.5,
    )

    result = evaluate_dca.evaluate_dataset(
        tmp_path / "unlabeled.csv",
        include_target=False,
        n_clusters=2,
    )

    assert captured["n_clusters"] == 2
    assert result["ari"] is None
    assert result["silhouette"] == 0.5


def test_evaluate_dataset_skips_silhouette_for_one_cluster(
    monkeypatch,
    tmp_path,
):
    features = np.array([
        [0.0, 0.0],
        [0.1, 0.1],
        [0.2, 0.2],
    ])
    true_labels = np.array([0, 0, 0])
    predicted_labels = np.array([0, 0, 0])

    monkeypatch.setattr(
        evaluate_dca,
        "load_csv_file",
        lambda *args, **kwargs: (features, true_labels),
    )
    monkeypatch.setattr(
        evaluate_dca,
        "ip_dca",
        lambda *args, **kwargs: {
            "labels": predicted_labels,
            "iterations": 3,
        },
    )

    def unexpected_silhouette(*args, **kwargs):
        pytest.fail("Silhouette should not be calculated for one cluster")

    monkeypatch.setattr(
        evaluate_dca,
        "silhouette_score",
        unexpected_silhouette,
    )
    monkeypatch.setattr(
        evaluate_dca,
        "adjusted_rand_score",
        lambda actual, predicted: 1.0,
    )

    result = evaluate_dca.evaluate_dataset(
        tmp_path / "one_cluster.csv",
    )

    assert result["clusters"] == 1
    assert result["silhouette"] is None
    assert result["ari"] == 1.0


def test_evaluate_dataset_calls_pca_plot_when_path_provided(
    monkeypatch,
    tmp_path,
):
    features = np.array([
        [0.0, 0.0],
        [0.1, 0.1],
        [0.9, 0.9],
        [1.0, 1.0],
    ])
    true_labels = np.array([0, 0, 1, 1])
    predicted_labels = np.array([0, 0, 1, 1])
    plot_path = tmp_path / "plots" / "result.png"

    monkeypatch.setattr(
        evaluate_dca,
        "load_csv_file",
        lambda *args, **kwargs: (features, true_labels),
    )
    monkeypatch.setattr(
        evaluate_dca,
        "ip_dca",
        lambda *args, **kwargs: {
            "labels": predicted_labels,
            "iterations": 5,
        },
    )
    monkeypatch.setattr(
        evaluate_dca,
        "silhouette_score",
        lambda X, labels: 0.6,
    )
    monkeypatch.setattr(
        evaluate_dca,
        "adjusted_rand_score",
        lambda actual, predicted: 1.0,
    )

    captured = {}

    def fake_save_pca_plot(*args, **kwargs):
        captured["args"] = args
        captured["kwargs"] = kwargs

    monkeypatch.setattr(
        evaluate_dca,
        "save_pca_plot",
        fake_save_pca_plot,
    )

    evaluate_dca.evaluate_dataset(
        tmp_path / "sample.csv",
        pca_plot_path=plot_path,
        random_state=123,
    )

    assert captured["args"][0] is features
    assert captured["args"][1] is predicted_labels
    assert captured["args"][2] is true_labels
    assert captured["args"][3] == plot_path
    assert captured["kwargs"]["random_state"] == 123


def test_format_duration():
    assert evaluate_dca.format_duration(59) == "00:59"
    assert evaluate_dca.format_duration(60) == "01:00"
    assert evaluate_dca.format_duration(3661) == "01:01:01"
    assert evaluate_dca.format_duration(-10) == "00:00"

def test_print_results_formats_float_values(capsys):
    results = [
        {
            "dataset": "customers.csv",
            "samples": 100,
            "features": 4,
            "clusters": 3,
            "silhouette": 0.75678,
            "davies_bouldin": 0.4321,
            "ari": 0.91234,
            "runtime_seconds": 1.23456,
        }
    ]

    evaluate_dca.print_results(results)

    output = capsys.readouterr().out

    assert "customers.csv" in output
    assert "Samples" in output
    assert "Features" in output
    assert "Clusters" in output
    assert "0.7568" in output
    assert "0.9123" in output
    assert "1.2346" in output


def test_save_csv_creates_file_and_writes_results(tmp_path):
    import csv

    output_path = tmp_path / "results" / "evaluation.csv"

    results = [
        {
            "dataset": "customers.csv",
            "samples": 100,
            "features": 4,
            "clusters": 3,
            "silhouette": 0.75,
            "ari": 0.9,
            "runtime_seconds": 1.25,
        },
        {
            "dataset": "iris.csv",
            "samples": 150,
            "features": 4,
            "clusters": 3,
            "silhouette": 0.82,
            "ari": 0.95,
            "runtime_seconds": 2.5,
        },
    ]

    evaluate_dca.save_csv(results, output_path)

    assert output_path.exists()

    with output_path.open("r", encoding="utf-8", newline="") as file:
        rows = list(csv.DictReader(file))

    assert len(rows) == 2
    assert rows[0]["dataset"] == "customers.csv"
    assert rows[1]["dataset"] == "iris.csv"
    assert rows[0]["samples"] == "100"
    assert rows[0]["silhouette"] == "0.75"


def test_show_progress_displays_initial_progress(capsys, monkeypatch):
    monkeypatch.setattr(
        evaluate_dca.time,
        "perf_counter",
        lambda: 10.0,
    )

    evaluate_dca.show_progress(
        completed=0,
        total=4,
        dataset_name="customers.csv",
        start_time=10.0,
    )

    output = capsys.readouterr().out

    assert "0.0%" in output
    assert "customers.csv" in output
    assert "ETA --:--" in output


def test_show_progress_displays_completion(capsys, monkeypatch):
    monkeypatch.setattr(
        evaluate_dca.time,
        "perf_counter",
        lambda: 20.0,
    )

    evaluate_dca.show_progress(
        completed=4,
        total=4,
        dataset_name="customers.csv",
        start_time=10.0,
    )

    output = capsys.readouterr().out

    assert "100.0%" in output
    assert "customers.csv" in output
    assert "ETA 00:00" in output
    assert output.endswith("\n")

def test_save_pca_plot_with_true_labels(tmp_path):
    import matplotlib
    matplotlib.use("Agg")

    features = np.array([
        [0.0, 0.0],
        [0.1, 0.2],
        [0.9, 0.8],
        [1.0, 1.0],
    ])
    predicted_labels = np.array([0, 0, 1, 1])
    true_labels = np.array(["A", "A", "B", "B"])
    output_path = tmp_path / "plots" / "pca.png"

    evaluate_dca.save_pca_plot(
        features,
        predicted_labels,
        true_labels,
        output_path,
        random_state=42,
    )

    assert output_path.exists()
    assert output_path.stat().st_size > 0


def test_save_pca_plot_without_true_labels_and_one_feature(tmp_path):
    import matplotlib
    matplotlib.use("Agg")

    features = np.array([
        [0.0],
        [0.1],
        [0.9],
        [1.0],
    ])
    predicted_labels = np.array([0, 0, 1, 1])
    output_path = tmp_path / "pca_one_feature.png"

    evaluate_dca.save_pca_plot(
        features,
        predicted_labels,
        None,
        output_path,
        random_state=42,
    )

    assert output_path.exists()
    assert output_path.stat().st_size > 0


def test_save_pca_plot_creates_output_directory(tmp_path):
    import matplotlib
    matplotlib.use("Agg")

    features = np.array([
        [0.0, 0.0],
        [0.1, 0.2],
        [0.9, 0.8],
        [1.0, 1.0],
    ])
    predicted_labels = np.array([0, 0, 1, 1])
    output_path = tmp_path / "new_directory" / "nested" / "pca.png"

    evaluate_dca.save_pca_plot(
        features,
        predicted_labels,
        None,
        output_path,
        random_state=42,
    )

    assert output_path.exists()
    assert output_path.stat().st_size > 0

def test_evaluate_dataset_samples_large_dataset_for_silhouette(
    monkeypatch,
    tmp_path,
):
    features = np.random.default_rng(42).random((2100, 2))
    true_labels = np.tile([0, 1], 1050)
    predicted_labels = np.tile([0, 1], 1050)

    monkeypatch.setattr(
        evaluate_dca,
        "load_csv_file",
        lambda *args, **kwargs: (features, true_labels),
    )
    monkeypatch.setattr(
        evaluate_dca,
        "ip_dca",
        lambda *args, **kwargs: {
            "labels": predicted_labels,
            "iterations": 10,
        },
    )

    captured = {}

    def fake_silhouette(X, labels):
        captured["sample_count"] = len(X)
        captured["label_count"] = len(labels)
        return 0.65

    monkeypatch.setattr(
        evaluate_dca,
        "silhouette_score",
        fake_silhouette,
    )
    monkeypatch.setattr(
        evaluate_dca,
        "adjusted_rand_score",
        lambda actual, predicted: 1.0,
    )

    result = evaluate_dca.evaluate_dataset(
        tmp_path / "large.csv",
        random_state=42,
    )

    assert result["samples"] == 2100
    assert result["silhouette"] == 0.65
    assert captured["sample_count"] == 2000
    assert captured["label_count"] == 2000


def test_evaluate_dataset_skips_silhouette_when_clusters_exceed_sample_size(
    monkeypatch,
    tmp_path,
):
    features = np.random.default_rng(42).random((2101, 2))
    predicted_labels = np.arange(2101)

    monkeypatch.setattr(
        evaluate_dca,
        "load_csv_file",
        lambda *args, **kwargs: (features, None),
    )
    monkeypatch.setattr(
        evaluate_dca,
        "ip_dca",
        lambda *args, **kwargs: {
            "labels": predicted_labels,
            "iterations": 10,
        },
    )

    def unexpected_silhouette(*args, **kwargs):
        pytest.fail("Silhouette should be skipped when clusters exceed sample size")

    monkeypatch.setattr(
        evaluate_dca,
        "silhouette_score",
        unexpected_silhouette,
    )

    result = evaluate_dca.evaluate_dataset(
        tmp_path / "many_clusters.csv",
        include_target=False,
        n_clusters=2101,
    )

    assert result["samples"] == 2101
    assert result["clusters"] == 2101
    assert result["silhouette"] is None
    assert result["ari"] is None

def test_main_raises_when_no_datasets_exist(monkeypatch):
    monkeypatch.setattr(
        evaluate_dca,
        "DATA_DIR",
        pytest.MonkeyPatch.context().__enter__().tmpdir
        if False else evaluate_dca.DATA_DIR,
    )

    from pathlib import Path

    monkeypatch.setattr(
        evaluate_dca,
        "DATA_DIR",
        Path("nonexistent_test_directory"),
    )

    monkeypatch.setattr(
        "sys.argv",
        ["evaluate_dca"],
    )

    with pytest.raises(FileNotFoundError, match="No CSV datasets"):
        evaluate_dca.main()


@pytest.mark.parametrize(
    ("arguments", "error_message"),
    [
        (
            ["evaluate_dca", "--no-target"],
            "--n-clusters is required",
        ),
        (
            [
                "evaluate_dca",
                "--no-target",
                "--n-clusters",
                "3",
                "--target-column",
                "label",
            ],
            "--target-column cannot be used with --no-target",
        ),
    ],
)
def test_main_rejects_invalid_arguments(
    monkeypatch,
    tmp_path,
    arguments,
    error_message,
):
    (tmp_path / "sample.csv").write_text(
        "x,y,target\n1,2,A\n3,4,B\n",
        encoding="utf-8",
    )

    monkeypatch.setattr(evaluate_dca, "DATA_DIR", tmp_path)
    monkeypatch.setattr("sys.argv", arguments)

    with pytest.raises(SystemExit) as exc_info:
        evaluate_dca.main()

    assert exc_info.value.code == 2


def test_main_runs_dataset_and_exports_csv(
    monkeypatch,
    tmp_path,
    capsys,
):
    import csv

    data_dir = tmp_path / "data"
    results_dir = tmp_path / "results"
    data_dir.mkdir()

    (data_dir / "sample.csv").write_text(
        "x,y,target\n1,2,A\n2,3,A\n8,9,B\n9,10,B\n",
        encoding="utf-8",
    )

    monkeypatch.setattr(evaluate_dca, "DATA_DIR", data_dir)
    monkeypatch.setattr(evaluate_dca, "RESULTS_DIR", results_dir)
    monkeypatch.setattr(
        "sys.argv",
        ["evaluate_dca", "--dataset", "sample", "--n-init", "1"],
    )

    monkeypatch.setattr(
        evaluate_dca,
        "evaluate_dataset",
        lambda path, **kwargs: {
            "dataset": path.name,
            "samples": 4,
            "features": 2,
            "clusters": 2,
            "silhouette": 0.75,
            "davies_bouldin": 0.45,
            "ari": 1.0,
            "runtime_seconds": 0.5,
            "iterations": 10,
        },
    )

    evaluate_dca.main()

    output_path = results_dir / "sample_dca_results.csv"

    assert output_path.exists()

    with output_path.open("r", encoding="utf-8", newline="") as file:
        rows = list(csv.DictReader(file))

    assert len(rows) == 1
    assert rows[0]["dataset"] == "sample.csv"

    output = capsys.readouterr().out
    assert "CSV exported to:" in output

def test_main_raises_when_no_datasets_exist(monkeypatch, tmp_path):
    monkeypatch.setattr(evaluate_dca, "DATA_DIR", tmp_path)
    monkeypatch.setattr("sys.argv", ["evaluate_dca"])

    with pytest.raises(FileNotFoundError, match="No CSV datasets"):
        evaluate_dca.main()
