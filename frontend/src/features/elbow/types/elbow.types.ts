import { PaginationParams } from "@/types/api.types";
import { TaskStatus } from "@/types/common.types";

export interface ElbowConfiguration {
  k_min: number;
  k_max: number;
  step?: number;
  t: number;
  tol: number;
  max_iter: number;
  n_init: number;
  vns_init?: boolean;
  sample_size?: number | null;
}

export interface CreateElbowSearchPayload {
  name?: string;
  dataset_id: string;
  preprocessing_run_id?: string | null;
  algorithm_code: "IP_DCA" | string;
  configuration: ElbowConfiguration;
}

export interface ElbowSearch {
  elbow_search_id: string;
  name?: string | null;
  dataset_id: string;
  preprocessing_run_id?: string | null;
  algorithm_code?: string;
  k_min?: number;
  k_max?: number;
  step?: number;
  configuration?: ElbowConfiguration;
  estimated_k?: number | null;
  recommended_k?: number | null;
  selected_k?: number | null;
  status: TaskStatus;
  progress?: number | null;
  runtime_seconds?: number | null;
  created_at: string;
  completed_at?: string | null;
}

export interface ElbowListParams extends PaginationParams {
  dataset_id?: string;
  status?: TaskStatus | "";
}

export interface ElbowProgress {
  elbow_search_id: string;
  status: TaskStatus;
  progress: number | null;
  current_k?: number | null;
  message?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  runtime_seconds?: number | null;
  error_message?: string | null;
}

export interface ElbowPointItem {
  k: number;
  mssc: number;
  soft_mssc?: number | null;
  hard_mssc?: number | null;
  penalty?: number | null;
  penalized_objective?: number | null;
  objective_value?: number | null;
  iterations?: number | null;
  runtime_seconds?: number | null;
  execution_time_ms?: number | null;
  relative_drop_pct?: number | null;
}

export interface ElbowResult {
  elbow_search_id: string;
  dataset_id?: string;
  estimated_k?: number | null;
  recommended_k?: number | null;
  selected_k?: number | null;
  recommendation_reason?: string | null;
  points?: ElbowPointItem[];
  results?: ElbowPointItem[];
  k_values?: number[];
  mssc_values?: number[];
}

export interface ElbowChartPayload {
  elbow_search_id?: string;
  k_values?: number[];
  mssc_values?: number[];
  estimated_k?: number | null;
  recommended_k?: number | null;
  points?: ElbowPointItem[];
}