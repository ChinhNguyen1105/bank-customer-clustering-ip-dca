import { TaskStatus } from "@/types/common.types";

export interface ClusterFeatureStat {
  feature_name: string;
  mean?: number | null;
  median?: number | null;
  min?: number | null;
  max?: number | null;
  standard_deviation?: number | null;
  std?: number | null;
  statistics?: {
    global_mean?: number | null;
    global_std?: number | null;
    computed_methods?: string[];
    coordinate_space?: string;
  };
}

export interface ClusterProfileDetail {
  cluster_label: number;
  sample_count: number;
  percentage: number;
  profile_summary?: string;
  feature_statistics?: ClusterFeatureStat[];
  features?: ClusterFeatureStat[];
}

export interface ClusterProfilesEnvelope {
  experiment_id?: string;
  coordinate_space?: string;
  total_samples?: number;
  features?: string[];
  profiles: ClusterProfileDetail[];
}

export interface GenerateClusterProfilesPayload {
  features: string[];
  statistics: string[];
  include_categorical_distribution: boolean;
}

export interface ClusterSupportingStatistic {
  feature_name: string;
  cluster_mean: number;
  dataset_mean: number;
  difference_in_standard_deviations: number;
  comparison?: string;
  statement?: string;
}

export interface ClusterInterpretationResponse {
  experiment_id?: string;
  coordinate_space?: string;
  cluster_label: number;
  title?: string;
  summary: string;
  characteristics: Array<string | { feature_name: string; description: string }>;
  supporting_statistics?: ClusterSupportingStatistic[];
  interpretation_basis?: string;
}

export interface RecommendClusterPayload {
  business_context: string;
  recommendation_scope: string[];
}

export interface ClusterRecommendationEvidence {
  feature_name?: string;
  cluster_mean?: number;
  dataset_mean?: number;
  difference_in_standard_deviations?: number;
  comparison?: string;
  statement?: string;
}

export interface ClusterRecommendationItem {
  cluster_label?: number;
  feature_name?: string;
  observed_pattern?: string;
  evidence?: ClusterRecommendationEvidence;
  recommendation?: string;
  scope?: string;
  title?: string;
  description?: string;
  priority?: string;
}

export interface ClusterRecommendationResponse {
  experiment_id?: string;
  cluster_label: number;
  recommendations: ClusterRecommendationItem[];
  limitations?: string[];
}

export interface ExportClusterReportPayload {
  format: "CSV" | "JSON" | "PDF";
  include: string[];
}

export interface ExportClusterReportResponse {
  export_id?: string;
  artifact_id?: string;
  status: TaskStatus;
  file_name?: string;
}