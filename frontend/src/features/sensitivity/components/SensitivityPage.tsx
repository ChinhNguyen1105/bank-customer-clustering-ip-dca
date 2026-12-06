"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckSquare,
  History,
  Play,
  SlidersHorizontal,
  Square,
  StopCircle,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TaskProgressBar } from "@/components/common/TaskProgressBar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { queryKeys } from "@/lib/api/queryKeys";
import { formatNumber } from "@/lib/utils";
import { useTaskPolling } from "@/hooks/useTaskPolling";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import { useDatasetList } from "@/features/datasets/hooks/useDatasets";
import { usePreprocessingRuns } from "@/features/preprocessing/hooks/usePreprocessing";
import { sensitivityApi } from "../api/sensitivity.api";
import {
  useCancelSensitivity,
  useCreateSensitivity,
  useSensitivityChart,
  useSensitivityList,
  useSensitivityResults,
} from "../hooks/useSensitivity";
import {
  SensitivityAnalysisType,
  SensitivityResultRow,
} from "../types/sensitivity.types";

const PARAMETER_PRESETS: Record<
  string,
  { label: string; defaultValues: string; description: string }
> = {
  t: {
    label: "Proximal Step Size (t)",
    defaultValues: "0.1, 0.5, 1.0, 2.0, 5.0",
    description: "Controls proximal regularization penalty weight in DCA subproblems.",
  },
  n_init: {
    label: "Multi-Start Initializations (n_init)",
    defaultValues: "1, 3, 5, 10, 15",
    description: "Number of independent VNS + K-Means++ starting points.",
  },
  tol: {
    label: "Convergence Tolerance (tol)",
    defaultValues: "0.01, 0.001, 0.0001, 0.00001",
    description: "Stopping threshold for objective function improvement.",
  },
  max_iter: {
    label: "Maximum DCA Iterations (max_iter)",
    defaultValues: "50, 100, 200, 300, 500",
    description: "Upper iteration bound per initialization run.",
  },
};

const INIT_METHOD_OPTIONS = [
  { code: "VNS", label: "K-Means++ with Variable Neighborhood Search (VNS)" },
  { code: "KMEANS_PLUS_PLUS", label: "Standard K-Means++ (KMEANS_PLUS_PLUS)" },
  { code: "RANDOM_UNIFORM", label: "Uniform Random Centroids (RANDOM_UNIFORM)" },
];

const METRIC_OPTIONS = [
  { code: "MSSC", label: "MSSC Objective (↓)" },
  { code: "SILHOUETTE", label: "Silhouette Score (↑)" },
  { code: "DAVIES_BOULDIN", label: "Davies-Bouldin Index (↓)" },
];

export function SensitivityPage() {
  const queryClient = useQueryClient();
  const {
    activeDatasetId,
    setActiveDatasetId,
    activePreprocessingRunId,
    setActivePreprocessingRunId,
    selectedOptimalK,
  } = useWorkspaceStore();

  const [analysisType, setAnalysisType] =
    useState<SensitivityAnalysisType>("PARAMETER");
  const [name, setName] = useState("IP-DCA Proximal Step (t) Sensitivity");
  const [nClusters, setNClusters] = useState<number>(selectedOptimalK ?? 4);

  // Base configuration parameters
  const [baseT, setBaseT] = useState<number>(1.0);
  const [baseTol, setBaseTol] = useState<number>(0.0001);
  const [baseNInit, setBaseNInit] = useState<number>(5);
  const [baseMaxIter, setBaseMaxIter] = useState<number>(300);

  // Mode 1: PARAMETER
  const [paramName, setParamName] = useState<string>("t");
  const [paramValuesText, setParamValuesText] = useState<string>(
    PARAMETER_PRESETS.t.defaultValues
  );

  // Mode 2: INITIALIZATION
  const [selectedInitMethods, setSelectedInitMethods] = useState<string[]>([
    "VNS",
    "KMEANS_PLUS_PLUS",
  ]);

  const [selectedMetrics, setSelectedMetrics] = useState<string[]>([
    "MSSC",
    "SILHOUETTE",
    "DAVIES_BOULDIN",
  ]);
  const [chartMetric, setChartMetric] = useState<string>("MSSC");
  const [activeAnalysisId, setActiveAnalysisId] = useState<string | null>(null);

  const { data: datasetListRes } = useDatasetList({ page: 1, page_size: 50 });
  const { data: preprocessingRuns = [] } = usePreprocessingRuns(activeDatasetId ?? "");
  const effectiveRunId = activePreprocessingRunId || preprocessingRuns.find((r) => r.status === "COMPLETED")?.run_id || preprocessingRuns[0]?.run_id || null;

  useEffect(() => {
    if (!activeDatasetId) return;
    const completedRuns = preprocessingRuns.filter((r) => r.status === "COMPLETED");
    if (
      completedRuns.length > 0 &&
      (!activePreprocessingRunId ||
        !completedRuns.some((r) => r.run_id === activePreprocessingRunId))
    ) {
      setActivePreprocessingRunId(completedRuns[0].run_id);
    }
  }, [
    activeDatasetId,
    preprocessingRuns,
    activePreprocessingRunId,
    setActivePreprocessingRunId,
  ]);
  const datasets = datasetListRes?.data ?? [];

  const {
    data: historyRes,
    isLoading: isHistoryLoading,
    refetch: refetchHistory,
  } = useSensitivityList({
    page: 1,
    page_size: 15,
    dataset_id: activeDatasetId || undefined,
  });

  const createMutation = useCreateSensitivity();
  const cancelMutation = useCancelSensitivity();

  const { data: progressData } = useTaskPolling({
    queryKey: queryKeys.sensitivity.progress(activeAnalysisId ?? ""),
    fetcher: () => sensitivityApi.getProgress(activeAnalysisId!),
    enabled: Boolean(activeAnalysisId),
    intervalMs: 1500,
    onComplete: () => {
      if (activeAnalysisId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.sensitivity.results(activeAnalysisId),
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.sensitivity.chart(activeAnalysisId, chartMetric),
        });
        refetchHistory();
      }
    },
  });

  const selectedHistoryItem = historyRes?.data?.find(
    (item) => item.analysis_id === activeAnalysisId
  );

  const effectiveStatus =
    progressData?.status ?? selectedHistoryItem?.status ?? "PENDING";
  const isCompleted = effectiveStatus === "COMPLETED";
  const isRunning =
    effectiveStatus === "PENDING" ||
    effectiveStatus === "QUEUED" ||
    effectiveStatus === "RUNNING";

  const { data: resultsData, isLoading: isResultsLoading } =
    useSensitivityResults(activeAnalysisId ?? "", isCompleted);

  const { data: chartEndpointData } = useSensitivityChart(
    activeAnalysisId ?? "",
    chartMetric,
    isCompleted
  );

  const handleParamNameChange = (newParam: string) => {
    setParamName(newParam);
    const preset = PARAMETER_PRESETS[newParam];
    if (preset) {
      setParamValuesText(preset.defaultValues);
      setName(`IP-DCA ${preset.label} Sensitivity`);
    }
  };

  const toggleInitMethod = (code: string) => {
    setSelectedInitMethods((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const toggleMetric = (code: string) => {
    setSelectedMetrics((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const parsedParameterValues = useMemo(() => {
    return paramValuesText
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => !Number.isNaN(n) && Number.isFinite(n));
  }, [paramValuesText]);



  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDatasetId) return;

    const base_configuration = {
      n_clusters: nClusters,
      t: baseT,
      tol: baseTol,
      n_init: baseNInit,
      max_iter: baseMaxIter,
      random_state: 42,
    };

    try {
      if (analysisType === "PARAMETER") {
        if (parsedParameterValues.length < 2) return;
        const created = await createMutation.mutateAsync({
          name: name.trim() || `IP-DCA Parameter Sweep (${paramName})`,
          dataset_id: activeDatasetId,
          preprocessing_run_id: effectiveRunId,
          analysis_type: "PARAMETER",
          algorithm: "IP_DCA",
          base_configuration,
          parameter_name: paramName,
          parameter_values: parsedParameterValues,
          evaluation_metrics: selectedMetrics,
        });
        setActiveAnalysisId(created.analysis_id);
      } else {
        if (selectedInitMethods.length < 2) return;
        const created = await createMutation.mutateAsync({
          name: name.trim() || "IP-DCA Initialization Sensitivity",
          dataset_id: activeDatasetId,
          preprocessing_run_id: effectiveRunId,
          analysis_type: "INITIALIZATION",
          algorithm: "IP_DCA",
          base_configuration,
          initialization_methods: selectedInitMethods,
          evaluation_metrics: selectedMetrics,
        });
        setActiveAnalysisId(created.analysis_id);
      }
    } catch {
      // Error is captured by createMutation.error and rendered in <ErrorAlert />
    }
  };

  // Normalize rows from /results (supports nested { mean, standard_deviation } and flat numbers)
  const normalizedRows = useMemo(() => {
    const extractMetric = (
      row: SensitivityResultRow,
      flatVal: number | null | undefined,
      keys: string[]
    ): { mean: number | null; std: number | null } => {
      if (flatVal !== undefined && flatVal !== null) {
        return { mean: Number(flatVal), std: null };
      }
      if (row.metrics) {
        for (const k of keys) {
          const entry = row.metrics[k];
          if (entry !== undefined && entry !== null) {
            if (typeof entry === "number") {
              return { mean: entry, std: null };
            }
            if (typeof entry === "object" && "mean" in entry && entry.mean !== null) {
              return {
                mean: Number(entry.mean),
                std:
                  entry.standard_deviation !== undefined &&
                  entry.standard_deviation !== null
                    ? Number(entry.standard_deviation)
                    : null,
              };
            }
          }
        }
      }
      return { mean: null, std: null };
    };

    const raw = resultsData?.results ?? [];
    return raw.map((row: SensitivityResultRow) => {
      const xLabel =
        row.parameter_value !== undefined
          ? row.parameter_value
          : row.initialization_method ?? "—";

      const msscStat = extractMetric(row, row.mssc, ["mssc", "MSSC"]);
      const silStat = extractMetric(row, row.silhouette_score, [
        "silhouette",
        "SILHOUETTE",
      ]);
      const dbStat = extractMetric(row, row.davies_bouldin_index, [
        "davies_bouldin",
        "DAVIES_BOULDIN",
      ]);
      const runtime = row.runtime_seconds ?? null;

      return {
        xLabel,
        mssc: msscStat.mean,
        msscStd: msscStat.std,
        silhouette: silStat.mean,
        silhouetteStd: silStat.std,
        daviesBouldin: dbStat.mean,
        daviesBouldinStd: dbStat.std,
        runs:
          row.successful_runs !== undefined && row.requested_runs !== undefined
            ? `${row.successful_runs}/${row.requested_runs}`
            : null,
        runtime,
      };
    });
  }, [resultsData]);

  // Chart series prefers dedicated /chart endpoint if returned, otherwise falls back to /results
  const chartSeries = useMemo(() => {
    if (
      chartEndpointData &&
      Array.isArray(chartEndpointData.points) &&
      chartEndpointData.points.length > 0
    ) {
      return chartEndpointData.points.map((pt) => ({
        x: pt.x,
        y: Number(pt.y),
      }));
    }

    return normalizedRows
      .map((r) => {
        const yVal =
          chartMetric === "SILHOUETTE"
            ? r.silhouette
            : chartMetric === "DAVIES_BOULDIN"
            ? r.daviesBouldin
            : r.mssc;
        return yVal !== null ? { x: r.xLabel, y: Number(yVal) } : null;
      })
      .filter((item): item is { x: string | number; y: number } => item !== null);
  }, [chartEndpointData, normalizedRows, chartMetric]);

  const effectiveAnalysisType =
    resultsData?.analysis_type ?? selectedHistoryItem?.analysis_type ?? analysisType;

  const historyList = historyRes?.data ?? [];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Hyperparameter & Initialization Sensitivity"
        description="Evaluate IP-DCA stability across proximal step sizes, stopping tolerances, multi-start budgets, and initialization strategies."
        badge="Sensitivity Analysis"
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Left Panel: Configuration Form */}
        <Card className="lg:col-span-1">
          <div className="mb-4 flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-brand-indigo" />
            <h2 className="text-base font-bold text-brand-navy">
              Configure Sensitivity Sweep
            </h2>
          </div>

          {createMutation.error && (
            <div className="mb-4">
              <ErrorAlert
                error={createMutation.error}
                title="Sensitivity Execution Failed"
              />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Analysis Type Switcher */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-navy">
                Analysis Type
              </label>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-brand-mist/60 bg-brand-canvas p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAnalysisType("PARAMETER");
                    setName(`IP-DCA ${PARAMETER_PRESETS[paramName]?.label ?? paramName} Sensitivity`);
                  }}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                    analysisType === "PARAMETER"
                      ? "bg-brand-navy text-white shadow-sm"
                      : "text-brand-navy/75 hover:text-brand-navy"
                  }`}
                >
                  Parameter Sweep
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAnalysisType("INITIALIZATION");
                    setName("IP-DCA Initialization Sensitivity");
                  }}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                    analysisType === "INITIALIZATION"
                      ? "bg-brand-navy text-white shadow-sm"
                      : "text-brand-navy/75 hover:text-brand-navy"
                  }`}
                >
                  Initialization
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-navy">
                Analysis Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 text-xs text-brand-navy focus:border-brand-indigo focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-navy">
                Target Dataset
              </label>
              <select
                value={activeDatasetId ?? ""}
                onChange={(e) => setActiveDatasetId(e.target.value || null)}
                className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 text-xs text-brand-navy focus:border-brand-indigo focus:outline-none"
              >
                <option value="">-- Select Dataset --</option>
                {datasets.map((ds) => (
                  <option key={ds.dataset_id} value={ds.dataset_id}>
                    {ds.name} ({ds.dataset_id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-navy">
                Preprocessing Run (Required for Non-Numeric Datasets)
              </label>
              <select
                value={effectiveRunId ?? ""}
                onChange={(e) => setActivePreprocessingRunId(e.target.value || null)}
                className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy focus:border-brand-indigo focus:outline-none"
              >
                <option value="">None (Raw Dataset)</option>
                {preprocessingRuns.map((run) => (
                  <option key={run.run_id} value={run.run_id}>
                    {run.run_id} ({run.status}{run.output_rows ? ` • ${run.output_rows} rows` : ""})
                  </option>
                ))}
              </select>
            </div>

            {/* Base IP-DCA Configuration */}
            <div className="space-y-2 rounded-xl border border-brand-mist/50 bg-brand-canvas/35 p-3">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-brand-navy">
                Base IP-DCA Configuration
              </span>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-0.5 block text-[11px] text-brand-indigo">
                    Clusters (K)
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={50}
                    value={nClusters}
                    onChange={(e) => setNClusters(Number(e.target.value))}
                    className="h-8 w-full rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] text-brand-indigo">
                    Base Step (t)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min={0.0001}
                    value={baseT}
                    onChange={(e) => setBaseT(Number(e.target.value))}
                    className="h-8 w-full rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] text-brand-indigo">
                    Base n_init
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={baseNInit}
                    onChange={(e) => setBaseNInit(Number(e.target.value))}
                    className="h-8 w-full rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] text-brand-indigo">
                    Base tol
                  </label>
                  <input
                    type="number"
                    step="any"
                    min={1e-9}
                    value={baseTol}
                    onChange={(e) => setBaseTol(Number(e.target.value))}
                    className="h-8 w-full rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
                  />
                </div>
              </div>
            </div>

            {/* Mode-specific Controls */}
            {analysisType === "PARAMETER" ? (
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-brand-navy">
                    Target Parameter to Sweep
                  </label>
                  <select
                    value={paramName}
                    onChange={(e) => handleParamNameChange(e.target.value)}
                    className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                  >
                    {Object.entries(PARAMETER_PRESETS).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] text-brand-indigo">
                    {PARAMETER_PRESETS[paramName]?.description}
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-brand-navy">
                    Candidate Values ({parsedParameterValues.length} values, min 2)
                  </label>
                  <input
                    type="text"
                    value={paramValuesText}
                    onChange={(e) => setParamValuesText(e.target.value)}
                    placeholder="e.g. 0.1, 0.5, 1.0, 2.0, 5.0"
                    className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-brand-navy">
                  Initialization Methods ({selectedInitMethods.length} selected, min 2)
                </span>
                <div className="space-y-1.5">
                  {INIT_METHOD_OPTIONS.map((m) => {
                    const checked = selectedInitMethods.includes(m.code);
                    return (
                      <button
                        key={m.code}
                        type="button"
                        onClick={() => toggleInitMethod(m.code)}
                        className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                          checked
                            ? "border-brand-navy bg-brand-canvas font-semibold text-brand-navy"
                            : "border-brand-mist/60 bg-white text-brand-navy/80 hover:bg-brand-canvas/40"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {checked ? (
                            <CheckSquare className="h-4 w-4 text-brand-navy" />
                          ) : (
                            <Square className="h-4 w-4 text-brand-mist" />
                          )}
                          <span>{m.label}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Evaluation Metrics */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-brand-navy">
                Evaluation Metrics ({selectedMetrics.length})
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {METRIC_OPTIONS.map((m) => {
                  const active = selectedMetrics.includes(m.code);
                  return (
                    <button
                      key={m.code}
                      type="button"
                      onClick={() => toggleMetric(m.code)}
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                        active
                          ? "border-brand-navy bg-brand-navy text-white"
                          : "border-brand-mist bg-white text-brand-navy hover:bg-brand-canvas"
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={
                !activeDatasetId ||
                selectedMetrics.length === 0 ||
                (analysisType === "PARAMETER" &&
                  parsedParameterValues.length < 2) ||
                (analysisType === "INITIALIZATION" &&
                  selectedInitMethods.length < 2) ||
                createMutation.isPending
              }
            >
              <Play className="h-4 w-4" />
              <span>
                {createMutation.isPending
                  ? "Starting Sweep..."
                  : "Run Sensitivity Analysis"}
              </span>
            </Button>
          </form>
        </Card>

        {/* Right Panel: Chart, Results Table & History */}
        <div className="space-y-6 lg:col-span-2">
          {activeAnalysisId && (
            <Card className="space-y-6 border-brand-indigo/40">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-brand-indigo">
                    Sensitivity Trajectory & Metrics
                  </span>
                  <h2 className="font-mono text-base font-bold text-brand-navy">
                    {activeAnalysisId}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  {isCompleted && (
                    <select
                      value={chartMetric}
                      onChange={(e) => setChartMetric(e.target.value)}
                      className="h-8 rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
                    >
                      {METRIC_OPTIONS.map((m) => (
                        <option key={m.code} value={m.code}>
                          Plot: {m.label}
                        </option>
                      ))}
                    </select>
                  )}

                  {isRunning && (
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={cancelMutation.isPending}
                      onClick={() => cancelMutation.mutate(activeAnalysisId)}
                    >
                      <StopCircle className="h-3.5 w-3.5" />
                      <span>Cancel</span>
                    </Button>
                  )}
                </div>
              </div>

              <TaskProgressBar
                status={effectiveStatus}
                progress={
                  progressData?.progress ?? (isCompleted ? 100 : null)
                }
                message={
                  progressData?.current_step ??
                  progressData?.message ??
                  undefined
                }
              />

              {isResultsLoading && (
                <div className="py-8 text-center text-xs text-brand-indigo">
                  Loading sensitivity analysis results...
                </div>
              )}

              {isCompleted && chartSeries.length > 0 && (
                <div className="rounded-xl border border-brand-mist/50 bg-white p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-brand-indigo" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-brand-navy">
                      {chartMetric} Sensitivity Curve (
                      {resultsData?.parameter_name ?? effectiveAnalysisType})
                    </h3>
                  </div>

                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      {effectiveAnalysisType === "PARAMETER" ? (
                        <LineChart
                          data={chartSeries}
                          margin={{ top: 10, right: 24, left: 10, bottom: 10 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#A9B5DF"
                            strokeOpacity={0.35}
                          />
                          <XAxis
                            dataKey="x"
                            tick={{ fill: "#2D336B", fontSize: 12 }}
                          />
                          <YAxis tick={{ fill: "#2D336B", fontSize: 12 }} />
                          <Tooltip
                            formatter={(val: unknown) =>
                              formatNumber(Number(val), 4)
                            }
                            contentStyle={{
                              borderRadius: "10px",
                              borderColor: "#A9B5DF",
                              fontSize: "12px",
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="y"
                            name={chartMetric}
                            stroke="#2D336B"
                            strokeWidth={2.5}
                            dot={{ r: 4.5, fill: "#2D336B" }}
                          />
                        </LineChart>
                      ) : (
                        <BarChart
                          data={chartSeries}
                          margin={{ top: 10, right: 24, left: 10, bottom: 10 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#A9B5DF"
                            strokeOpacity={0.35}
                          />
                          <XAxis
                            dataKey="x"
                            tick={{ fill: "#2D336B", fontSize: 12 }}
                          />
                          <YAxis tick={{ fill: "#2D336B", fontSize: 12 }} />
                          <Tooltip
                            formatter={(val: unknown) =>
                              formatNumber(Number(val), 4)
                            }
                            contentStyle={{
                              borderRadius: "10px",
                              borderColor: "#A9B5DF",
                              fontSize: "12px",
                            }}
                          />
                          <Bar
                            dataKey="y"
                            name={chartMetric}
                            fill="#2D336B"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      )}
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {isCompleted && normalizedRows.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-brand-mist/50">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                        <th className="px-4 py-2.5 font-semibold">
                          {resultsData?.parameter_name
                            ? `Parameter (${resultsData.parameter_name})`
                            : "Variant"}
                        </th>
                        <th className="px-4 py-2.5 font-semibold">MSSC (↓)</th>
                        <th className="px-4 py-2.5 font-semibold">
                          Silhouette (↑)
                        </th>
                        <th className="px-4 py-2.5 font-semibold">
                          Davies-Bouldin (↓)
                        </th>
                        <th className="px-4 py-2.5 font-semibold">
                          Runtime (s)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-mist/30 bg-white">
                      {normalizedRows.map((row, idx) => (
                        <tr key={`${row.xLabel}-${idx}`}>
                          <td className="px-4 py-2.5 font-mono font-bold text-brand-navy">
                            {String(row.xLabel)}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-brand-navy">
                            {formatNumber(row.mssc, 4)}
                            {row.msscStd !== null && row.msscStd > 0 && (
                              <span className="ml-1 text-[10px] text-brand-indigo">
                                (±{formatNumber(row.msscStd, 2)})
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-mono font-semibold text-emerald-700">
                            {formatNumber(row.silhouette, 4)}
                            {row.silhouetteStd !== null && row.silhouetteStd > 0 && (
                              <span className="ml-1 text-[10px] text-brand-indigo">
                                (±{formatNumber(row.silhouetteStd, 4)})
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-brand-navy">
                            {formatNumber(row.daviesBouldin, 4)}
                            {row.daviesBouldinStd !== null && row.daviesBouldinStd > 0 && (
                              <span className="ml-1 text-[10px] text-brand-indigo">
                                (±{formatNumber(row.daviesBouldinStd, 4)})
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-brand-indigo">
                            {formatNumber(row.runtime, 3)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}

          {/* Sensitivity History */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-brand-indigo" />
                <h2 className="text-base font-bold text-brand-navy">
                  Sensitivity Analysis History
                </h2>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => refetchHistory()}
              >
                Refresh
              </Button>
            </div>

            {isHistoryLoading ? (
              <p className="text-xs text-brand-indigo">
                Loading sensitivity history...
              </p>
            ) : historyList.length === 0 ? (
              <p className="text-xs text-brand-indigo">
                No sensitivity analysis runs recorded yet. Configure a parameter sweep or initialization comparison on the left.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-brand-mist/50">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                      <th className="px-4 py-2.5 font-semibold">ID / Name</th>
                      <th className="px-4 py-2.5 font-semibold">Mode</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                      <th className="px-4 py-2.5 text-right font-semibold">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-mist/30 bg-white">
                    {historyList.map((item) => (
                      <tr
                        key={item.analysis_id}
                        className="hover:bg-brand-canvas/40"
                      >
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-brand-navy">
                            {item.name}
                          </p>
                          <p className="font-mono text-[11px] text-brand-indigo">
                            {item.analysis_id} • {item.dataset_id}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-brand-indigo">
                          {item.analysis_type}
                          {item.parameter_name ? ` (${item.parameter_name})` : ""}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Button
                            size="sm"
                            variant={
                              activeAnalysisId === item.analysis_id
                                ? "primary"
                                : "outline"
                            }
                            onClick={() =>
                              setActiveAnalysisId(item.analysis_id)
                            }
                          >
                            View Results
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}