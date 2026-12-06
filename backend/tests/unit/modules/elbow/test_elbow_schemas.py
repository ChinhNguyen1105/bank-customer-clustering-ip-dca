import pytest
from pydantic import ValidationError

from app.modules.elbow.schemas import ElbowConfiguration


def test_accepts_valid_elbow_configuration():
    config = ElbowConfiguration(k_min=2, k_max=8, step=2, n_init=2)
    assert config.objective_code == "SOFT_MSSC"
    assert list(range(config.k_min, config.k_max + 1, config.step)) == [2, 4, 6, 8]


@pytest.mark.parametrize(
    "payload",
    [
        {"k_min": 1, "k_max": 5},
        {"k_min": 3, "k_max": 3},
        {"k_min": 2, "k_max": 5, "step": 2},
        {"k_min": 2, "k_max": 8, "objective_code": "SILHOUETTE"},
        {"k_min": 2, "k_max": 8, "n_init": 0},
    ],
)
def test_rejects_invalid_configuration(payload):
    with pytest.raises(ValidationError):
        ElbowConfiguration(**payload)
