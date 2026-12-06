import { http } from "@/lib/api/axios";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { TaskStatus } from "@/types/common.types";
import {
  ClusterInterpretationResponse,
  ClusterProfileDetail,
  ClusterProfilesEnvelope,
  ClusterRecommendationResponse,
  ExportClusterReportPayload,
  ExportClusterReportResponse,
  GenerateClusterProfilesPayload,
  RecommendClusterPayload,
} from "../types/clusterAnalysis.types";

export const clusterAnalysisApi = {
  generate: (experimentId: string, payload: GenerateClusterProfilesPayload) =>
    http.post<ClusterProfilesEnvelope, GenerateClusterProfilesPayload>(
      ENDPOINTS.EXPERIMENTS.CLUSTER_PROFILES(experimentId),
      payload
    ),

  list: (experimentId: string) =>
    http.get<ClusterProfileDetail[] | ClusterProfilesEnvelope>(
      ENDPOINTS.EXPERIMENTS.CLUSTER_PROFILES(experimentId)
    ),

  getDetail: (experimentId: string, clusterLabel: number) =>
    http.get<ClusterProfileDetail>(
      ENDPOINTS.EXPERIMENTS.CLUSTER_PROFILE_DETAIL(experimentId, clusterLabel)
    ),

  interpret: (
    experimentId: string,
    clusterLabel: number,
    include_feature_comparison = true
  ) =>
    http.post<ClusterInterpretationResponse, { include_feature_comparison: boolean }>(
      ENDPOINTS.EXPERIMENTS.CLUSTER_INTERPRET(experimentId, clusterLabel),
      { include_feature_comparison }
    ),

  recommend: (
    experimentId: string,
    clusterLabel: number,
    payload: RecommendClusterPayload
  ) =>
    http.post<ClusterRecommendationResponse, RecommendClusterPayload>(
      ENDPOINTS.EXPERIMENTS.CLUSTER_RECOMMEND(experimentId, clusterLabel),
      payload
    ),

  exportReport: (experimentId: string, payload: ExportClusterReportPayload) =>
    http.post<ExportClusterReportResponse, ExportClusterReportPayload>(
      ENDPOINTS.EXPERIMENTS.CLUSTER_EXPORT(experimentId),
      payload
    ),
};