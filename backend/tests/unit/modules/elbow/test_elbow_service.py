import pytest

from app.algorithms.ip_dca.elbow_dca import estimate_elbow_k
from app.modules.elbow.service import ElbowSearchService


def test_estimate_elbow_uses_maximum_distance_from_endpoint_chord():
    # A pronounced bend at K=4.
    assert estimate_elbow_k([2, 3, 4, 5, 6], [100, 70, 25, 20, 18]) == 4


def test_estimate_elbow_rejects_less_than_three_points():
    with pytest.raises(ValueError, match="At least three"):
        estimate_elbow_k([2, 3], [10, 5])


@pytest.mark.parametrize("value, expected", [(1, 1), ("elbow_12", 12), ("12", 12)])
def test_parse_id(value, expected):
    assert ElbowSearchService.parse_id(value) == expected


def test_parse_id_rejects_invalid_identifier():
    with pytest.raises(Exception):
        ElbowSearchService.parse_id("elbow_x")
