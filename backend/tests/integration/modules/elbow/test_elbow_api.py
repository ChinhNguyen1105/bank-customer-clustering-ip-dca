from app.modules.elbow import service as elbow_service_module


def _fake_ip_dca(X, n_clusters, **kwargs):
    values = {2: 100.0, 3: 70.0, 4: 25.0, 5: 20.0, 6: 18.0}
    value = values[n_clusters]
    if kwargs.get("progress_callback"):
        for index in range(kwargs.get("n_init", 1)):
            kwargs["progress_callback"](index + 1, kwargs.get("n_init", 1))
    import numpy as np
    return {
        "labels": np.arange(len(X)) % n_clusters,
        "mssc": value,
        "soft_mssc": value,
        "hard_mssc": value + 1.0,
        "penalty": 0.1,
        "normalized_penalty": 0.01,
        "penalized_objective": value + 1.0,
        "iterations": 5,
    }


def test_create_execute_monitor_chart_and_select_k(elbow_client, monkeypatch):
    monkeypatch.setattr(elbow_service_module, "ip_dca", _fake_ip_dca)
    response = elbow_client.post(
        "/api/ip-dca/elbow-searches",
        json={
            "name": "test elbow",
            "dataset_id": "ds_1",
            "configuration": {
                "k_min": 2,
                "k_max": 6,
                "step": 1,
                "n_init": 1,
                "max_iter": 5,
                "random_state": 7,
                "vns_init": False,
                "objective_code": "SOFT_MSSC",
            },
        },
    )
    assert response.status_code == 202, response.text
    search_id = response.json()["data"]["elbow_search_id"]

    progress = elbow_client.get(f"/api/ip-dca/elbow-searches/{search_id}/progress")
    assert progress.status_code == 200
    assert progress.json()["data"]["status"] == "COMPLETED"
    assert progress.json()["data"]["progress"] == 100.0

    results = elbow_client.get(f"/api/ip-dca/elbow-searches/{search_id}/results")
    assert results.status_code == 200
    assert len(results.json()["data"]["results"]) == 5
    assert results.json()["data"]["estimated_k"] == 4

    chart = elbow_client.get(f"/api/ip-dca/elbow-searches/{search_id}/chart")
    assert chart.status_code == 200
    assert len(chart.json()["data"]["points"]) == 5
    assert chart.json()["data"]["chart_artifact_id"] is not None

    selected = elbow_client.post(
        f"/api/ip-dca/elbow-searches/{search_id}/select-k",
        json={"selected_k": 5},
    )
    assert selected.status_code == 200
    assert selected.json()["data"]["estimated_k"] == 4
    assert selected.json()["data"]["selected_k"] == 5


def test_rejects_invalid_k_range(elbow_client):
    response = elbow_client.post(
        "/api/ip-dca/elbow-searches",
        json={
            "dataset_id": "ds_1",
            "configuration": {"k_min": 2, "k_max": 3},
        },
    )
    assert response.status_code == 422


def test_rejects_k_selection_not_evaluated(elbow_client, monkeypatch):
    monkeypatch.setattr(elbow_service_module, "ip_dca", _fake_ip_dca)
    response = elbow_client.post(
        "/api/ip-dca/elbow-searches",
        json={
            "dataset_id": "ds_1",
            "configuration": {"k_min": 2, "k_max": 4, "n_init": 1},
        },
    )
    assert response.status_code == 202
    search_id = response.json()["data"]["elbow_search_id"]
    selected = elbow_client.post(
        f"/api/ip-dca/elbow-searches/{search_id}/select-k",
        json={"selected_k": 7},
    )
    assert selected.status_code == 422


def test_execution_integrates_with_real_ip_dca_core(elbow_client):
    response = elbow_client.post(
        "/api/ip-dca/elbow-searches",
        json={
            "dataset_id": "ds_1",
            "configuration": {
                "k_min": 2,
                "k_max": 4,
                "n_init": 1,
                "max_iter": 5,
                "random_state": 11,
                "vns_init": False,
            },
        },
    )
    assert response.status_code == 202, response.text
    search_id = response.json()["data"]["elbow_search_id"]
    result = elbow_client.get(f"/api/ip-dca/elbow-searches/{search_id}/results")
    assert result.status_code == 200
    assert result.json()["data"]["status"] == "COMPLETED"
    assert len(result.json()["data"]["results"]) == 3
    assert all(row["soft_mssc"] is not None for row in result.json()["data"]["results"])
