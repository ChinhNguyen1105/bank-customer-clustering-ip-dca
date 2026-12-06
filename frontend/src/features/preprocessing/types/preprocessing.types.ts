import { TaskStatus } from "@/types/common.types";
import { PreviewRow } from "@/features/datasets/types/dataset.types";

export interface DatasetFeature {
  name: string;
  data_type: "numeric" | "categorical" | string;
  missing_count: number;
  unique_count: number;
  is_numeric: boolean;
}

export interface MissingValueStrategy {
  numeric: "mean" | "median" | "most_frequent" | "drop";
  categorical: "most_frequent" | "constant" | "drop";
}

export interface OutlierStrategy {
  method: "NONE" | "IQR" | "Z_SCORE";
  parameters: Record<string, unknown>;
}

export interface CategoricalEncodingConfig {
  method: "ONE_HOT" | "ORDINAL" | "NONE";
}

export interface ScalingConfig {
  method: "MIN_MAX" | "STANDARD" | "ROBUST" | "NONE";
  feature_range?: [number, number];
}

export interface CreatePreprocessingConfigPayload {
  name: string;
  selected_features: string[];
  excluded_features: string[];
  missing_value_strategy: MissingValueStrategy;
  outlier_strategy: OutlierStrategy;
  categorical_encoding: CategoricalEncodingConfig;
  scaling: ScalingConfig;
}

export interface PreprocessingConfig extends CreatePreprocessingConfigPayload {
  preprocessing_config_id?: string;
  id?: string;
  dataset_id: string;
  created_at?: string;
}

export interface PreprocessingRun {
  preprocessing_run_id: string;
  dataset_id?: string;
  preprocessing_config_id?: string;
  status: TaskStatus;
  progress?: number | null;
  input_rows?: number | null;
  output_rows?: number | null;
  input_features?: number | null;
  output_features?: number | null;
  output_artifact_id?: string | null;
  feature_names?: string[];
  error_message?: string | null;
}

export interface PreprocessedPreview {
  preprocessing_run_id?: string;
  columns: string[];
  rows: PreviewRow[];
  total_rows: number;
  limit?: number;
  offset?: number;
}