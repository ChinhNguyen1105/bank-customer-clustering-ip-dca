import { PaginationParams } from "@/types/api.types";
import { TaskStatus } from "@/types/common.types";

export type SensitivityAnalysisType = "PARAMETER" | "INITIALIZATION";

export interface SensitivityBaseConfig {
  n_clusters: number;
  t?: number;
  tol?: number;
  n_init?: number;
  max_iter?: number;
  random_state?: number;
  [key: string]: unknown;
}

export interface ParameterSensitivityPayload {
  name: string;
  dataset_id: string;
  preprocessing_run_id?: string | null;
  analysis_type: "PARAMETER";
  algorithm: string;
  base_configuration: SensitivityBaseConfig;
  parameter_name: string;
  parameter_values: number[];
  evaluation_metrics: string[];
}

export interface InitializationSensitivityPayload {
  name: string;
  dataset_id: string;
  preprocessing_run_id?: string | null;
  analysis_type: "INITIALIZATION";
  algorithm: string;
  base_configuration: SensitivityBaseConfig;
  initialization_methods: string[];
  evaluation_metrics: string[];
}

export type CreateSensitivityPayload =
  | ParameterSensitivityPayload
  | InitializationSensitivityPayload;

export interface SensitivitySummary {
  analysis_id: string;
  name: string;
  dataset_id: string;
  preprocessing_run_id?: string | null;
  analysis_type: SensitivityAnalysisType;
  algorithm?: string;
  parameter_name?: string | null;
  status: TaskStatus;
  progress?: number | null;
  created_at: string;
  completed_at?: string | null;
}

export interface SensitivityProgress {
  analysis_id: string;
  status: TaskStatus;
  progress: number | null;
  current_step?: string | null;
  message?: string | null;
}

export interface MetricStatValue {
  mean: number | null;
  standard_deviation?: number | null;
}

export interface SensitivityResultRow {
  parameter_values?: Record<string, number | string>;
  parameter_value?: number | string;
  initialization_method?: string;
  mssc?: number | null;
  hard_mssc?: number | null;
  penalized_objective?: number | null;
  silhouette_score?: number | null;
  davies_bouldin_index?: number | null;
  iterations?: number | null;
  runtime_seconds?: number | null;
  successful_runs?: number | null;
  requested_runs?: number | null;
  metrics?: Record<string, number | MetricStatValue | null>;
  [key: string]: unknown;
}

export interface SensitivityResultsPayload {
  analysis_id: string;
  name?: string;
  status: TaskStatus;
  analysis_type: SensitivityAnalysisType;
  parameter_name?: string | null;
  results: SensitivityResultRow[];
}

export interface SensitivityChartPayload {
  x_axis: string;
  y_axis: string;
  points: Array<{ x: number | string; y: number }>;
  chart_artifact_id?: string | number | null;
}

export interface SensitivityListParams extends PaginationParams {
  dataset_id?: string;
  analysis_type?: SensitivityAnalysisType;
  status?: TaskStatus;
}