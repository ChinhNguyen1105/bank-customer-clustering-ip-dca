import { http } from "@/lib/api/axios";
import { ENDPOINTS } from "@/lib/api/endpoints";
import {
  CentroidProfileResponse,
  ClusterAssignmentItem,
  ClusterSizesResponse,
  CompareExperimentsPayload,
  CompareExperimentsResponse,
  EvaluationMetricsPayload,
  ProjectionVisualizationResponse,
  RunEvaluationPayload,
} from "../types/evaluation.types";

export const evaluationApi = {
  runEvaluation: (experimentId: string, payload?: RunEvaluationPayload) =>
    http.post<EvaluationMetricsPayload, RunEvaluationPayload>(
      ENDPOINTS.EXPERIMENTS.EVALUATIONS(experimentId),
      payload ?? {
        metrics: ["SILHOUETTE", "ARI", "MSSC", "HARD_MSSC", "DAVIES_BOULDIN"],
        sample_size: 2000,
        random_state: 42,
      }
    ),

  getEvaluations: (experimentId: string) =>
    http.get<EvaluationMetricsPayload | EvaluationMetricsPayload[]>(
      ENDPOINTS.EXPERIMENTS.EVALUATIONS(experimentId)
    ),

  getProjection: (experimentId: string, method = "PCA") =>
    http.get<ProjectionVisualizationResponse>(
      ENDPOINTS.EXPERIMENTS.VIZ_PROJECTION(experimentId),
      { params: { method } }
    ),

  getClusterSizes: (experimentId: string) =>
    http.get<ClusterSizesResponse>(
      ENDPOINTS.EXPERIMENTS.VIZ_CLUSTER_SIZES(experimentId)
    ),

  getCentroidProfile: (experimentId: string) =>
    http.get<CentroidProfileResponse>(
      ENDPOINTS.EXPERIMENTS.VIZ_CENTROID_PROFILE(experimentId)
    ),

  getAssignments: (
    experimentId: string,
    params?: { cluster_label?: number; cluster?: number; page?: number; page_size?: number }
  ) =>
    http.getPaginated<ClusterAssignmentItem>(
      ENDPOINTS.EXPERIMENTS.ASSIGNMENTS(experimentId),
      { params }
    ),

  compareExperiments: (payload: CompareExperimentsPayload) =>
    http.post<CompareExperimentsResponse, CompareExperimentsPayload>(
      ENDPOINTS.EXPERIMENTS.COMPARE,
      payload
    ),
};
