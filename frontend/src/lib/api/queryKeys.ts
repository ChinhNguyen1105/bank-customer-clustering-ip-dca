export const queryKeys = {
  datasets: {
    all: ["datasets"] as const,
    list: (params?: Record<string, unknown>) =>
      ["datasets", "list", params ?? {}] as const,
    detail: (id: string) => ["datasets", "detail", id] as const,
    preview: (id: string, params?: Record<string, unknown>) =>
      ["datasets", "preview", id, params ?? {}] as const,
    features: (id: string) => ["datasets", "features", id] as const,
  },
  preprocessing: {
    all: ["preprocessing"] as const,
    configs: (datasetId: string) =>
      ["preprocessing", "configs", datasetId] as const,
    configDetail: (configId: string) =>
      ["preprocessing", "configDetail", configId] as const,
    run: (runId: string) => ["preprocessing", "run", runId] as const,
    runPreview: (runId: string, params?: Record<string, unknown>) =>
      ["preprocessing", "runPreview", runId, params ?? {}] as const,
  },
  algorithms: {
    all: ["algorithms"] as const,
    list: () => ["algorithms", "list"] as const,
    doc: (code: string) => ["algorithms", "doc", code] as const,
    objective: (code: string) => ["algorithms", "objective", code] as const,
    updateProcess: (code: string) =>
      ["algorithms", "updateProcess", code] as const,
    parameters: (code: string) => ["algorithms", "parameters", code] as const,
  },
  experiments: {
    all: ["experiments"] as const,
    list: (params?: Record<string, unknown>) =>
      ["experiments", "list", params ?? {}] as const,
    detail: (id: string) => ["experiments", "detail", id] as const,
    progress: (id: string) => ["experiments", "progress", id] as const,
    results: (id: string) => ["experiments", "results", id] as const,
    initializations: (id: string) =>
      ["experiments", "initializations", id] as const,
    logs: (id: string, params?: Record<string, unknown>) =>
      ["experiments", "logs", id, params ?? {}] as const,
  },
  elbow: {
    all: ["elbow"] as const,
    list: (params?: Record<string, unknown>) =>
      ["elbow", "list", params ?? {}] as const,
    detail: (id: string) => ["elbow", "detail", id] as const,
    progress: (id: string) => ["elbow", "progress", id] as const,
    results: (id: string) => ["elbow", "results", id] as const,
    chart: (id: string) => ["elbow", "chart", id] as const,
  },
  evaluation: {
    all: ["evaluation"] as const,
    metrics: (id: string) => ["evaluation", "metrics", id] as const,
    projection: (id: string, method = "PCA") =>
      ["evaluation", "projection", id, method] as const,
    clusterSizes: (id: string) =>
      ["evaluation", "clusterSizes", id] as const,
    centroidProfile: (id: string) =>
      ["evaluation", "centroidProfile", id] as const,
    assignments: (id: string, params?: Record<string, unknown>) =>
      ["evaluation", "assignments", id, params ?? {}] as const,
  },
  comparison: {
    all: ["comparison"] as const,
    supported: () => ["comparison", "supported"] as const,
    list: (params?: Record<string, unknown>) =>
      ["comparison", "list", params ?? {}] as const,
    progress: (id: string) => ["comparison", "progress", id] as const,
    results: (id: string) => ["comparison", "results", id] as const,
  },
  sensitivity: {
    all: ["sensitivity"] as const,
    list: (params?: Record<string, unknown>) =>
      ["sensitivity", "list", params ?? {}] as const,
    progress: (id: string) => ["sensitivity", "progress", id] as const,
    results: (id: string) => ["sensitivity", "results", id] as const,
    chart: (id: string, metric: string) =>
      ["sensitivity", "chart", id, metric] as const,
  },
  clusterAnalysis: {
    profiles: (id: string) => ["clusterAnalysis", "profiles", id] as const,
  },
  artifacts: {
    all: ["artifacts"] as const,
    list: (params?: Record<string, unknown>) =>
      ["artifacts", "list", params ?? {}] as const,
    detail: (id: string) => ["artifacts", "detail", id] as const,
  },
  privacy: {
    all: ["privacy"] as const,
    policy: () => ["privacy", "policy"] as const,
    audits: (params?: Record<string, unknown>) =>
      ["privacy", "audits", params ?? {}] as const,
  },
};