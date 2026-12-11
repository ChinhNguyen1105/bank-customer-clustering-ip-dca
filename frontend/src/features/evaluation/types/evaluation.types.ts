export interface EvaluationMetricsPayload {
  evaluation_id?: string;
  experiment_id: string;
  silhouette_score?: number | null;
  davies_bouldin_index?: number | null;
  calinski_harabasz_index?: number | null;
  mssc?: number | null;
  hard_mssc?: number | null;
  inertia?: number | null;
  adjusted_rand_index?: number | null;
  ari?: number | null;
  normalized_mutual_info?: number | null;
  nmi?: number | null;
  purity?: number | null;
  has_ground_truth?: boolean;
  evaluated_at?: string;
  created_at?: string;
  metrics?: Record<string, number | null>;
}

export interface RunEvaluationPayload {
  metrics?: string[];
  target_column?: string | null;
  sample_size?: number | null;
  random_state?: number;
  include_external?: boolean;
  ground_truth_column?: string | null;
}

export interface ProjectionPoint {
  sample_index?: number;
  id?: string | number;
  x: number;
  y: number;
  cluster: number;
  is_centroid?: boolean;
}

export interface ProjectionVisualizationResponse {
  experiment_id?: string;
  method?: string;
  explained_variance?: number[];
  points?: ProjectionPoint[];
  centroids?: ProjectionPoint[];
}

export interface ClusterSizeItem {
  cluster: number | string;
  label?: string;
  count: number;
  percentage?: number;
}

export interface ClusterSizesResponse {
  experiment_id?: string;
  total_samples?: number;
  clusters?: ClusterSizeItem[];
  cluster_sizes?: Record<string, number>;
}

export interface CentroidProfileItem {
  cluster: number | string;
  label?: string;
  features: Record<string, number>;
}

export interface CentroidProfileResponse {
  experiment_id?: string;
  feature_names?: string[];
  profiles?: CentroidProfileItem[];
  centroids?: number[][];
}

export interface ClusterAssignmentItem {
  record_number?: number;
  row_index?: number;
  customer_id?: string | number;
  cluster_label?: number;
  cluster?: number;
  membership?: number | number[] | null;
  confidence?: number | null;
  distance_to_centroid?: number | null;
  membership_probability?: number | null;
  features?: Record<string, string | number | null>;
}

export interface CompareExperimentsPayload {
  experiment_ids: string[];
  metrics?: string[];
}

export interface ComparedExperimentRow {
  experiment_id: string;
  name?: string;
  algorithm?: string;
  algorithm_code?: string;
  dataset_id?: string;
  n_clusters?: number;
  mssc?: number | null;
  hard_mssc?: number | null;
  penalized_objective?: number | null;
  silhouette_score?: number | null;
  davies_bouldin_index?: number | null;
  calinski_harabasz_index?: number | null;
  adjusted_rand_index?: number | null;
  normalized_mutual_info?: number | null;
  iterations?: number | null;
  runtime_seconds?: number | null;
  metrics?: {
    SILHOUETTE?: number | null;
    DAVIES_BOULDIN?: number | null;
    CALINSKI_HARABASZ?: number | null;
    MSSC?: number | null;
    HARD_MSSC?: number | null;
    ARI?: number | null;
    NMI?: number | null;
    RUNTIME?: number | null;
    [key: string]: number | null | undefined;
  };
  unavailable_metrics?: string[];
}

export interface CompareExperimentsResponse {
  experiments?: ComparedExperimentRow[];
  comparison?: ComparedExperimentRow[];
  dataset_comparison?: {
    same_dataset: boolean;
    dataset_ids: string[];
    warning: string | null;
  };
}
