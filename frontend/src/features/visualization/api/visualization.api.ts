import { http } from "@/lib/api/axios";
import { ENDPOINTS } from "@/lib/api/endpoints";
import {
  ClusterCenterItem,
  ClusterDistributionItem,
  LabelComparisonData,
  PcaVisualizationData,
} from "../types/visualization.types";

export const visualizationApi = {
  getClusters: (
    experimentId: string,
    params?: { method?: string; dimensions?: number; sample_size?: number }
  ) =>
    http.get<PcaVisualizationData>(
      ENDPOINTS.EXPERIMENTS.VIS_CLUSTERS(experimentId),
      { params }
    ),

  getPca: (
    experimentId: string,
    params?: { dimensions?: 2 | 3; sample_size?: number; random_state?: number }
  ) =>
    http.get<PcaVisualizationData>(
      ENDPOINTS.EXPERIMENTS.VIS_PCA(experimentId),
      { params }
    ),

  getDistribution: (experimentId: string) =>
    http.get<ClusterDistributionItem[] | { clusters?: ClusterDistributionItem[]; cluster_sizes?: Record<string, number> }>(
      ENDPOINTS.EXPERIMENTS.VIS_DISTRIBUTION(experimentId)
    ),

  getLabelComparison: (experimentId: string, target_column: string) =>
    http.get<LabelComparisonData>(
      ENDPOINTS.EXPERIMENTS.VIS_LABEL_COMPARISON(experimentId),
      { params: { target_column } }
    ),

  getClusterCenters: (experimentId: string) =>
    http.get<ClusterCenterItem[] | { centroids?: number[][]; feature_names?: string[] }>(
      ENDPOINTS.EXPERIMENTS.CLUSTER_CENTERS(experimentId)
    ),
};