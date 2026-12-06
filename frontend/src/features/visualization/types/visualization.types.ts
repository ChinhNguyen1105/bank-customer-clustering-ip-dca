export interface ScatterPoint {
  x: number;
  y: number;
  z?: number;
  cluster?: number;
  cluster_label?: number;
  id?: string | number;
  sample_index?: number;
  is_centroid?: boolean;
}

export interface PcaVisualizationData {
  method?: string;
  dimensions: 2 | 3;
  explained_variance_ratio?: number[];
  explained_variance?: number[];
  points: ScatterPoint[];
  artifact_id?: string | number | null;
}

export interface ClusterDistributionItem {
  cluster_label?: number;
  cluster?: number;
  sample_count?: number;
  count?: number;
  percentage?: number;
}

export interface ClusterCenterItem {
  cluster_label?: number;
  cluster?: number;
  center: Record<string, number> | number[];
}

export interface LabelComparisonItem {
  predicted_cluster: number;
  true_label: string;
  count: number;
}

export interface LabelComparisonData {
  target_column: string;
  labels: LabelComparisonItem[];
}