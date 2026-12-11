import { PaginationParams } from "@/types/api.types";
import { TaskStatus } from "@/types/common.types";

export interface SupportedAlgorithm {
  algorithm_code: string;
  name: string;
  description?: string;
  supported: boolean;
  default_parameters?: Record<string, unknown>;
}

export interface ComparisonAlgorithmConfig {
  algorithm_code: string;
  parameters: Record<string, unknown>;
}

export interface CreateComparisonPayload {
  name: string;
  dataset_id: string;
  preprocessing_run_id?: string | null;
  algorithms: ComparisonAlgorithmConfig[];
  evaluation_metrics: string[];
}

export interface ComparisonSummary {
  comparison_id: string;
  name: string;
  dataset_id: string;
  preprocessing_run_id?: string | null;
  status: TaskStatus;
  progress?: number | null;
  algorithms?: ComparisonAlgorithmConfig[];
  created_at: string;
  completed_at?: string | null;
}

export interface ComparisonProgress {
  comparison_id: string;
  status: TaskStatus;
  progress: number | null;
  current_step?: string | null;
  message?: string | null;
}

export interface ComparisonResultRow {
  algorithm_code: string;
  algorithm_name?: string;
  n_clusters?: number;
  clusters_found?: number | null;
  status?: TaskStatus;
  silhouette_score?: number | null;
  davies_bouldin_index?: number | null;
  calinski_harabasz_index?: number | null;
  mssc?: number | null;
  ari?: number | null;
  ari_score?: number | null;
  nmi?: number | null;
  runtime_seconds?: number | null;
  iterations?: number | null;
  metrics?: Record<string, number | null>;
  error_message?: string | null;
}

export interface ComparisonResults {
  comparison_id: string;
  name?: string;
  dataset_id?: string;
  status: TaskStatus;
  results: ComparisonResultRow[];
}

export interface ComparisonListParams extends PaginationParams {
  dataset_id?: string;
  status?: TaskStatus;
}