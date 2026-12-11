import { PaginationParams } from "@/types/api.types";
import { TaskStatus } from "@/types/common.types";

export interface ExperimentParameters {
  t: number;
  tol: number;
  max_iter: number;
  n_init: number;
  vns_init?: boolean;
}

export interface CreateExperimentPayload {
  name: string;
  dataset_id: string;
  preprocessing_run_id?: string | null;
  algorithm_code: "IP_DCA" | string;
  n_clusters: number;
  random_state?: number;
  parameters?: ExperimentParameters;
  configuration?: Record<string, unknown>;
  runtime_seconds?: number | null;
}

export interface Experiment {
  experiment_id: string;
  name: string;
  dataset_id: string;
  preprocessing_run_id?: string | null;
  algorithm_code: string;
  n_clusters?: number;
  parameters?: ExperimentParameters;
  configuration?: Record<string, unknown>;
  runtime_seconds?: number | null;
  status: TaskStatus;
  progress?: number | null;
  best_objective?: number | null;
  execution_time_ms?: number | null;
  created_at: string;
  completed_at?: string | null;
}

export interface ExperimentListParams extends PaginationParams {
  dataset_id?: string;
  algorithm_code?: string;
  status?: TaskStatus | "";
}

export interface ExperimentProgress {
  experiment_id: string;
  status: TaskStatus;
  progress: number | null;
  current_initialization?: number | null;
  max_initializations?: number | null;
  current_init?: number | null;
  total_inits?: number | null;
  current_iter?: number | null;
  current_objective?: number | null;
  message?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  runtime_seconds?: number | null;
  error_message?: string | null;
}

export interface ExperimentResult {
  experiment_id: string;
  status?: TaskStatus;
  actual_cluster_count?: number;
  best_init_index?: number | null;
  best_objective?: number;
  mssc?: number;
  hard_mssc?: number;
  penalty?: number;
  normalized_penalty?: number;
  penalized_objective?: number;
  rho?: number;
  rho_reduction_steps?: number;
  iterations: number;
  execution_time_ms?: number;
  runtime_seconds?: number;
  cluster_sizes?: Record<string, number>;
  centers?: number[][];
  centroids?: number[][];
  feature_names?: string[];
  labels_artifact_id?: string | null;
  centroids_artifact_id?: string | null;
}

export interface ExperimentInitialization {
  initialization_index?: number;
  init_index?: number;
  initialization_method?: string;
  objective_value: number;
  mssc?: number;
  iterations: number;
  runtime_seconds?: number;
  execution_time_ms?: number;
  is_selected?: boolean;
  is_best?: boolean;
  result_path?: string;
  created_at?: string;
}

export interface ExperimentLog {
  log_id?: string | number;
  id?: string | number;
  created_at?: string;
  timestamp?: string;
  level: "INFO" | "WARNING" | "ERROR" | string;
  message: string;
  details?: Record<string, unknown> | null;
}

export interface ExperimentExportResponse {
  export_id?: string;
  status?: string;
  supported_formats?: string[];
  artifact_id?: string;
  file_name?: string;
  download_url?: string;
}