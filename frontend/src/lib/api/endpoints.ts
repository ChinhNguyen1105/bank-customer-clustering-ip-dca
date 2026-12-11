export const ENDPOINTS = {
  HEALTH: "/health",
  DATASETS: {
    BASE: "/datasets",
    DETAIL: (id: string) => `/datasets/${id}`,
    PREVIEW: (id: string) => `/datasets/${id}/preview`,
    VALIDATE: (id: string) => `/datasets/${id}/validate`,
    FEATURES: (id: string) => `/datasets/${id}/features`,
    FEATURE_RANKING: (id: string) => `/datasets/${id}/feature-ranking`,
    PREPROCESSING_CONFIGS: (id: string) =>
      `/datasets/${id}/preprocessing-configs`,
    PREPROCESSING_RUNS: (id: string) => `/datasets/${id}/preprocessing-runs`,
    PRIVACY_VALIDATE: (id: string) =>
      `/datasets/${id}/privacy/validate-features`,
    PRIVACY_ANONYMIZE: (id: string) => `/datasets/${id}/privacy/anonymize`,
  },
  PREPROCESSING: {
    CONFIG_DETAIL: (id: string) => `/preprocessing-configs/${id}`,
    RUN_DETAIL: (id: string) => `/preprocessing-runs/${id}`,
    RUN_PREVIEW: (id: string) => `/preprocessing-runs/${id}/preview`,
  },
  ALGORITHMS: {
    BASE: "/algorithms",
    DOC: (code: string) => `/algorithms/${code}/documentation`,
    OBJECTIVE: (code: string) => `/algorithms/${code}/objective-function`,
    UPDATE_PROCESS: (code: string) => `/algorithms/${code}/update-process`,
    PARAMETERS: (code: string) => `/algorithms/${code}/parameters`,
  },
  EXPERIMENTS: {
    CLUSTER_PROFILES: (id: string) => `/experiments/${id}/cluster-profiles`,
    CLUSTER_PROFILE_DETAIL: (id: string, clusterLabel: number) =>
      `/experiments/${id}/cluster-profiles/${clusterLabel}`,
    CLUSTER_INTERPRET: (id: string, clusterLabel: number) =>
      `/experiments/${id}/cluster-profiles/${clusterLabel}/interpret`,
    CLUSTER_RECOMMEND: (id: string, clusterLabel: number) =>
      `/experiments/${id}/cluster-profiles/${clusterLabel}/recommend`,
    CLUSTER_EXPORT: (id: string) =>
      `/experiments/${id}/cluster-profiles/export`,
    VIS_CLUSTERS: (id: string) => `/experiments/${id}/visualizations/clusters`,
    VIS_PCA: (id: string) => `/experiments/${id}/visualizations/pca`,
    VIS_DISTRIBUTION: (id: string) =>
      `/experiments/${id}/visualizations/distribution`,
    VIS_LABEL_COMPARISON: (id: string) =>
      `/experiments/${id}/visualizations/label-comparison`,
    CLUSTER_CENTERS: (id: string) => `/experiments/${id}/cluster-centers`,
    BASE: "/experiments",
    DETAIL: (id: string) => `/experiments/${id}`,
    PROGRESS: (id: string) => `/experiments/${id}/progress`,
    CANCEL: (id: string) => `/experiments/${id}/cancel`,
    RESULTS: (id: string) => `/experiments/${id}/results`,
    INITIALIZATIONS: (id: string) => `/experiments/${id}/initializations`,
    LOGS: (id: string) => `/experiments/${id}/execution-logs`,
    EXPORTS: (id: string) => `/experiments/${id}/exports`,
    EVALUATIONS: (id: string) => `/experiments/${id}/evaluations`,
    VIZ_PROJECTION: (id: string) =>
      `/experiments/${id}/visualizations/projection`,
    VIZ_CLUSTER_SIZES: (id: string) =>
      `/experiments/${id}/visualizations/cluster-sizes`,
    VIZ_CENTROID_PROFILE: (id: string) =>
      `/experiments/${id}/visualizations/centroid-profile`,
    ASSIGNMENTS: (id: string) => `/experiments/${id}/assignments`,
    COMPARE: "/experiments/compare",
  },
  ELBOW: {
    BASE: "/elbow-searches",
    DETAIL: (id: string) => `/elbow-searches/${id}`,
    PROGRESS: (id: string) => `/elbow-searches/${id}/progress`,
    CANCEL: (id: string) => `/elbow-searches/${id}/cancel`,
    RESULTS: (id: string) => `/elbow-searches/${id}/results`,
    CHART: (id: string) => `/elbow-searches/${id}/chart`,
    SELECT_K: (id: string) => `/elbow-searches/${id}/select-k`,
  },
  COMPARISON: {
    SUPPORTED_ALGORITHMS: "/comparison-algorithms",
    BASE: "/algorithm-comparisons",
    DETAIL: (id: string) => `/algorithm-comparisons/${id}`,
    PROGRESS: (id: string) => `/algorithm-comparisons/${id}/progress`,
    CANCEL: (id: string) => `/algorithm-comparisons/${id}/cancel`,
    RESULTS: (id: string) => `/algorithm-comparisons/${id}/results`,
  },
  SENSITIVITY: {
    BASE: "/sensitivity-analyses",
    DETAIL: (id: string) => `/sensitivity-analyses/${id}`,
    PROGRESS: (id: string) => `/sensitivity-analyses/${id}/progress`,
    CANCEL: (id: string) => `/sensitivity-analyses/${id}/cancel`,
    RESULTS: (id: string) => `/sensitivity-analyses/${id}/results`,
    CHART: (id: string) => `/sensitivity-analyses/${id}/chart`,
  },
  ARTIFACTS: {
    BASE: "/artifacts",
    DETAIL: (id: string) => `/artifacts/${id}`,
    DOWNLOAD: (id: string) => `/artifacts/${id}/download`,
  },
  PRIVACY: {
    RETENTION_POLICY: "/privacy/retention-policy",
    RETENTION_POLICY_APPLY: "/privacy/retention-policy/apply",
    AUDITS: "/privacy/audits",
  },
} as const;
