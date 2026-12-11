import numpy as np
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from app.algorithms.benchmark_data import load_csv_file_with_feature_names
from app.algorithms.compare import evaluate_dataset as compare_evaluate_dataset
from app.algorithms.feature_selection import (
    apply_feature_subset,
    rank_feature_groups_by_pca,
    rank_features_by_pca,
)
from app.algorithms.model.fcm import fuzzy_c_means
from app.algorithms.model.kmeans import kmeans
from app.core.config import settings
from app.main import app
from app.modules.comparison import service as comparison_service_module
from app.modules.datasets.models import Dataset
from app.shared.dependencies.common import get_database


def test_kmeans_and_fcm_cluster_two_blobs():
    X = np.array(
        [
            [0.0, 0.0],
            [0.1, 0.0],
            [0.0, 0.1],
            [1.0, 1.0],
            [0.9, 1.0],
            [1.0, 0.9],
        ]
    )
    km = kmeans(X, k=2, max_iter=100, random_state=42)
    assert km["labels"].shape == (6,)
    assert len(np.unique(km["labels"])) == 2
    assert km["inertia"] >= 0

    fcm = fuzzy_c_means(X, 2, fuzziness=2.0, max_iter=100, tol=1e-6, random_state=42)
    assert fcm["labels"].shape == (6,)
    assert fcm["memberships"].shape == (2, 6)
    assert np.allclose(fcm["memberships"].sum(axis=0), 1.0)
    assert len(np.unique(fcm["labels"])) == 2
    assert fcm["objective"] >= 0


def test_feature_selection_pca_ranking_and_subset(tmp_path):
    csv_path = tmp_path / "bank.csv"
    csv_path.write_text(
        "customer_id,balance,spend,segment_cat,target\n"
        "C1,10,5,gold,A\n"
        "C2,12,6,gold,A\n"
        "C3,90,95,silver,B\n"
        "C4,92,98,silver,B\n",
        encoding="utf-8",
    )
    features, labels, names, groups = load_csv_file_with_feature_names(
        csv_path, target_column="target", has_header=True
    )
    assert labels is not None
    ranked, count = rank_features_by_pca(features, variance_threshold=0.95)
    assert len(ranked) == features.shape[1]
    assert 1 <= count <= features.shape[1]

    group_ranked = rank_feature_groups_by_pca(
        features, names, feature_groups=groups, variance_threshold=0.95
    )
    assert len(group_ranked) == 3
    assert any(item["recommended"] for item in group_ranked)

    subset = apply_feature_subset(features, [0, 1])
    assert subset.shape == (4, 2)


def test_compare_evaluate_dataset_runs_dca_kmeans_and_fcm(tmp_path):
    csv_path = tmp_path / "labeled.csv"
    csv_path.write_text(
        "x,y,label\n"
        "0.0,0.0,A\n"
        "0.1,0.0,A\n"
        "0.0,0.1,A\n"
        "10.0,10.0,B\n"
        "10.1,10.0,B\n"
        "10.0,10.1,B\n",
        encoding="utf-8",
    )
    rows = compare_evaluate_dataset(
        csv_path,
        target_column="label",
        has_header=True,
        n_init=2,
        max_iter=50,
        vns_init=False,
    )
    assert [r["algorithm"] for r in rows] == ["DCA", "KMeans", "FCM"]
    for row in rows:
        assert row["ari"] == pytest.approx(1.0)
        assert row["silhouette"] is not None
        assert row["davies_bouldin"] is not None
        assert row["mssc"] >= 0


def test_api_comparison_with_fcm_ari_and_pca_feature_ranking(
    db_engine, tmp_path, monkeypatch
):
    factory = sessionmaker(bind=db_engine, expire_on_commit=False)
    csv_path = tmp_path / "customers_labeled.csv"
    csv_path.write_text(
        "customer_id,x,y,target\n"
        "1,0.0,0.0,A\n"
        "2,0.1,0.0,A\n"
        "3,0.0,0.1,A\n"
        "4,10.0,10.0,B\n"
        "5,10.1,10.0,B\n"
        "6,10.0,10.1,B\n",
        encoding="utf-8",
    )
    with factory() as db:
        db.add(
            Dataset(
                id=1,
                name="customers_labeled",
                original_file_name="customers_labeled.csv",
                file_path=str(csv_path),
                file_format="csv",
                file_size=csv_path.stat().st_size,
                delimiter=",",
                encoding="utf-8",
                has_header=True,
                has_target=True,
                target_column="target",
                status="READY",
                row_count=6,
                column_count=4,
            )
        )
        db.commit()

    monkeypatch.setattr(comparison_service_module, "SessionLocal", factory)
    monkeypatch.setattr(settings, "STORAGE_ROOT", str(tmp_path / "storage"))

    def override_db():
        with factory() as db:
            yield db

    app.dependency_overrides[get_database] = override_db
    try:
        client = TestClient(app)

        ranking = client.get("/api/ip-dca/datasets/ds_1/feature-ranking")
        assert ranking.status_code == 200, ranking.text
        ranking_data = ranking.json()["data"]
        assert "customer_id" in ranking_data["excluded_columns"]
        assert "target" in ranking_data["excluded_columns"]
        assert set(ranking_data["recommended_features"]).issubset({"x", "y"})

        cmp_csv = tmp_path / "numeric_labeled.csv"
        cmp_csv.write_text(
            "x,y,target\n"
            "0.0,0.0,A\n"
            "0.1,0.0,A\n"
            "0.0,0.1,A\n"
            "10.0,10.0,B\n"
            "10.1,10.0,B\n"
            "10.0,10.1,B\n",
            encoding="utf-8",
        )
        with factory() as db:
            db.add(
                Dataset(
                    id=2,
                    name="numeric_labeled",
                    original_file_name="numeric_labeled.csv",
                    file_path=str(cmp_csv),
                    file_format="csv",
                    file_size=cmp_csv.stat().st_size,
                    delimiter=",",
                    encoding="utf-8",
                    has_header=True,
                    has_target=True,
                    target_column="target",
                    status="READY",
                    row_count=6,
                    column_count=3,
                )
            )
            db.commit()

        created = client.post(
            "/api/ip-dca/algorithm-comparisons",
            json={
                "name": "3-way benchmark",
                "dataset_id": "ds_2",
                "algorithms": [
                    {
                        "algorithm_code": "IP_DCA",
                        "parameters": {
                            "n_clusters": 2,
                            "n_init": 2,
                            "max_iter": 30,
                            "vns_init": False,
                        },
                    },
                    {
                        "algorithm_code": "KMEANS",
                        "parameters": {"n_clusters": 2, "n_init": 2, "max_iter": 30},
                    },
                    {
                        "algorithm_code": "FCM",
                        "parameters": {
                            "n_clusters": 2,
                            "fuzziness": 2.0,
                            "n_init": 2,
                            "max_iter": 30,
                        },
                    },
                ],
                "evaluation_metrics": ["SILHOUETTE", "DAVIES_BOULDIN", "MSSC", "ARI"],
            },
        )
        assert created.status_code == 202, created.text
        cmp_id = created.json()["data"]["comparison_id"]

        res = client.get(f"/api/ip-dca/algorithm-comparisons/{cmp_id}/results")
        assert res.status_code == 200, res.text
        rows = res.json()["data"]["results"]
        assert [r["algorithm_code"] for r in rows] == ["IP_DCA", "KMEANS", "FCM"]
        for r in rows:
            assert r["status"] == "COMPLETED"
            assert r["ari"] == pytest.approx(1.0)
            assert r["mssc"] >= 0
            assert r["iterations"] >= 1
    finally:
        app.dependency_overrides.clear()
