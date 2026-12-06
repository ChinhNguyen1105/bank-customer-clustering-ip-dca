from app.modules.visualization.service import VisualizationService


def test_pca_returns_points_and_centers(evaluation_context):
    db, exp=evaluation_context
    result=VisualizationService(db).pca("exp_1",dimensions=2,sample_size=6)
    assert result["method"]=="PCA"
    assert len(result["points"])==6
    assert len(result["centers"])==2
    assert len(result["explained_variance_ratio"])==2


def test_distribution_sums_to_total(evaluation_context):
    db, exp=evaluation_context
    result=VisualizationService(db).distribution("1")
    assert result["total_samples"]==6
    assert sum(x["sample_count"] for x in result["clusters"])==6
    assert sum(x["percentage"] for x in result["clusters"])==100


def test_label_comparison_counts_pairs(evaluation_context):
    db, exp=evaluation_context
    result=VisualizationService(db).label_comparison("1")
    assert result["target_column"]=="target"
    assert sum(x["count"] for x in result["labels"])==6


def test_cluster_centers_map_to_feature_names(evaluation_context):
    db, exp=evaluation_context
    result=VisualizationService(db).cluster_centers("1")
    assert result["feature_names"]==["x","y"]
    assert result["centers"][0]["center"]["x"]==0.03
