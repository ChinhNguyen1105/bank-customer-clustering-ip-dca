"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  CheckSquare,
  History,
  Play,
  Square,
  StopCircle,
  Trophy,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
import { comparisonApi } from "../api/comparison.api";
import {
  useCancelComparison,
  useComparisonList,
  useComparisonResults,
  useCreateComparison,
  useSupportedAlgorithms,
} from "../hooks/useComparison";
import { ComparisonResultRow } from "../types/comparison.types";

const METRIC_OPTIONS = [
  { code: "SILHOUETTE", label: "Silhouette Score (↑)" },
  { code: "DAVIES_BOULDIN", label: "Davies-Bouldin Index (↓)" },
  { code: "MSSC", label: "Hard MSSC / Inertia (↓)" },
  { code: "ARI", label: "Adjusted Rand Index — ARI (↑, if labeled)" },
];

export function ComparisonPage() {
  const queryClient = useQueryClient();
  const {
    activeDatasetId,
    setActiveDatasetId,
    activePreprocessingRunId,
    setActivePreprocessingRunId,
    selectedOptimalK,
  } = useWorkspaceStore();

  const [name, setName] = useState("IP-DCA vs K-Means & FCM Benchmark");
  const [nClusters, setNClusters] = useState<number>(selectedOptimalK ?? 4);
  const [tParam, setTParam] = useState<number>(10.0);
  const [tolParam, setTolParam] = useState<number>(0.000001);
  const [nInitParam, setNInitParam] = useState<number>(10);
  const [maxIterParam, setMaxIterParam] = useState<number>(1000);
  const [vnsInitParam, setVnsInitParam] = useState<boolean>(true);
  const [fuzzinessParam, setFuzzinessParam] = useState<number>(2.0);

  const [selectedAlgos, setSelectedAlgos] = useState<string[]>([]);
  const [selectedMetrics, setSelectedMetrics] = useState<string[]>([
    "SILHOUETTE",
    "DAVIES_BOULDIN",
    "MSSC",
    "ARI",
  ]);
  const [activeComparisonId, setActiveComparisonId] = useState<string | null>(
    null
  );

  const { data: datasetListRes } = useDatasetList({ page: 1, page_size: 50 });
  const { data: preprocessingRuns = [] } = usePreprocessingRuns(activeDatasetId ?? "");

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

  const { data: supportedAlgorithms = [] } = useSupportedAlgorithms();

  useEffect(() => {
    if (supportedAlgorithms.length > 0 && selectedAlgos.length === 0) {
      const defaults = supportedAlgorithms
        .filter((a) => a.supported !== false)
        .map((a) => a.algorithm_code);
      if (defaults.length > 0) {
        setSelectedAlgos(defaults);
      }
    }
  }, [supportedAlgorithms, selectedAlgos.length]);
  const {
    data: historyRes,
    isLoading: isHistoryLoading,
    refetch: refetchHistory,
  } = useComparisonList({
    page: 1,
    page_size: 15,
    dataset_id: activeDatasetId || undefined,
  });

  const createMutation = useCreateComparison();
  const cancelMutation = useCancelComparison();

  const { data: progressData } = useTaskPolling({
    queryKey: queryKeys.comparison.progress(activeComparisonId ?? ""),
    fetcher: () => comparisonApi.getProgress(activeComparisonId!),
    enabled: Boolean(activeComparisonId),
    intervalMs: 1500,
    onComplete: () => {
      if (activeComparisonId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.comparison.results(activeComparisonId),
        });
        refetchHistory();
      }
    },
  });

  const selectedHistoryItem = historyRes?.data?.find(
    (c) => c.comparison_id === activeComparisonId
  );

  const effectiveStatus =
    progressData?.status ?? selectedHistoryItem?.status ?? "PENDING";
  const isCompleted = effectiveStatus === "COMPLETED";
  const isRunning =
    effectiveStatus === "PENDING" ||
    effectiveStatus === "QUEUED" ||
    effectiveStatus === "RUNNING";

  const { data: resultsData, isLoading: isResultsLoading } =
    useComparisonResults(activeComparisonId ?? "", isCompleted);

  const toggleAlgo = (code: string) => {
    setSelectedAlgos((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const toggleMetric = (code: string) => {
    setSelectedMetrics((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleRunComparison = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDatasetId || selectedAlgos.length < 2) return;

    const algorithmsPayload = selectedAlgos.map((code) => {
      if (code === "IP_DCA") {
        return {
          algorithm_code: code,
          parameters: {
            n_clusters: nClusters,
            t: tParam,
            tol: tolParam,
            n_init: nInitParam,
            max_iter: maxIterParam,
            vns_init: vnsInitParam,
            random_state: 42,
          },
        };
      }
      if (code === "FCM") {
        return {
          algorithm_code: code,
          parameters: {
            n_clusters: nClusters,
            fuzziness: fuzzinessParam,
            tol: tolParam,
            n_init: nInitParam,
            max_iter: maxIterParam,
            random_state: 42,
          },
        };
      }
      if (code === "HIERARCHICAL" || code === "AGGLOMERATIVE") {
        return {
          algorithm_code: code,
          parameters: {
            n_clusters: nClusters,
            linkage: "ward",
          },
        };
      }
      return {
        algorithm_code: code,
        parameters: {
          n_clusters: nClusters,
          n_init: nInitParam,
          max_iter: maxIterParam,
          random_state: 42,
        },
      };
    });

    const created = await createMutation.mutateAsync({
      name: name.trim() || `Comparison K=${nClusters}`,
      dataset_id: activeDatasetId,
      preprocessing_run_id: activePreprocessingRunId || preprocessingRuns.find((r) => r.status === "COMPLETED")?.run_id || null,
      algorithms: algorithmsPayload,
      evaluation_metrics: selectedMetrics,
    });

    setActiveComparisonId(created.comparison_id);
  };

  // Normalize rows whether backend puts metrics flat or nested under row.metrics
  const normalizedRows = useMemo(() => {
    const raw = resultsData?.results ?? [];
    return raw.map((row: ComparisonResultRow) => ({
      algorithm_code: row.algorithm_code,
      algorithm_name: row.algorithm_name ?? row.algorithm_code,
      n_clusters: row.n_clusters ?? nClusters,
      clusters_found:
        row.clusters_found ?? row.metrics?.CLUSTERS_FOUND ?? null,
      silhouette:
        row.silhouette_score ?? row.metrics?.SILHOUETTE ?? null,
      davies_bouldin:
        row.davies_bouldin_index ?? row.metrics?.DAVIES_BOULDIN ?? null,
      ari:
        row.ari_score ?? row.ari ?? row.metrics?.ARI ?? null,
      mssc: row.mssc ?? row.metrics?.MSSC ?? null,
      iterations: row.iterations ?? row.metrics?.ITERATIONS ?? null,
      runtime_seconds:
        row.runtime_seconds ?? row.metrics?.RUNTIME ?? null,
    }));
  }, [resultsData, nClusters]);

  const bestSilhouetteAlgo = useMemo(() => {
    const valid = normalizedRows.filter((r) => r.silhouette !== null);
    if (valid.length === 0) return null;
    return valid.reduce((best, cur) =>
      (cur.silhouette ?? -1) > (best.silhouette ?? -1) ? cur : best
    ).algorithm_code;
  }, [normalizedRows]);

  const historyList = historyRes?.data ?? [];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Algorithm Benchmark Comparison"
        description="Run IP-DCA side-by-side against classical clustering baselines under identical dataset, preprocessing, and K configurations."
        badge="Algorithm Comparison"
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Left Panel: Benchmark Configuration Form */}
        <Card className="lg:col-span-1">
          <div className="mb-4 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-brand-indigo" />
            <h2 className="text-base font-bold text-brand-navy">
              Configure Benchmark
            </h2>
          </div>

          {createMutation.error && (
            <div className="mb-4">
              <ErrorAlert
                error={createMutation.error}
                title="Failed to Create Comparison"
              />
            </div>
          )}

          <form onSubmit={handleRunComparison} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-navy">
                Comparison Name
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
                value={activePreprocessingRunId ?? ""}
                onChange={(e) => setActivePreprocessingRunId(e.target.value || null)}
                className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy focus:border-brand-indigo focus:outline-none"
              >
                <option value="">None (Raw Dataset)</option>
                {preprocessingRuns.map((run) => (
                  <option key={run.run_id} value={run.run_id}>
                    {run.run_id} ({run.status} • {run.output_rows ?? "?"} rows)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-navy">
                  Clusters (K)
                </label>
                <input
                  type="number"
                  min={2}
                  max={50}
                  value={nClusters}
                  onChange={(e) => setNClusters(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-navy">
                  Multi-Start (n_init)
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={nInitParam}
                  onChange={(e) => setNInitParam(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-brand-navy">
                  IP-DCA Penalty (t)
                </label>
                <input
                  type="number"
                  step="any"
                  min={0.0001}
                  value={tParam}
                  onChange={(e) => setTParam(Number(e.target.value))}
                  className="h-8 w-full rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-brand-navy">
                  Tolerance (tol)
                </label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={tolParam}
                  onChange={(e) => setTolParam(Number(e.target.value))}
                  className="h-8 w-full rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-brand-navy">
                  Max Iter
                </label>
                <input
                  type="number"
                  min={1}
                  value={maxIterParam}
                  onChange={(e) => setMaxIterParam(Number(e.target.value))}
                  className="h-8 w-full rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 items-center gap-3 rounded-xl border border-brand-mist/50 bg-brand-canvas/40 p-2.5">
              <label className="flex items-center gap-2 text-xs font-medium text-brand-navy">
                <input
                  type="checkbox"
                  checked={vnsInitParam}
                  onChange={(e) => setVnsInitParam(e.target.checked)}
                  className="h-4 w-4 rounded border-brand-mist text-brand-navy"
                />
                <span>IP-DCA VNS Init</span>
              </label>

              <div>
                <label className="mb-0.5 block text-[11px] font-semibold text-brand-navy">
                  FCM Fuzziness (m &gt; 1)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={1.05}
                  value={fuzzinessParam}
                  onChange={(e) => setFuzzinessParam(Number(e.target.value))}
                  className="h-8 w-full rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
                />
              </div>
            </div>

            {/* Algorithms Multi-Select */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-brand-navy">
                Algorithms to Compare ({selectedAlgos.length} selected, min 2)
              </span>
              <div className="space-y-1.5">
                {supportedAlgorithms.map((algo) => {
                  const checked = selectedAlgos.includes(algo.algorithm_code);
                  const disabled = algo.supported === false;
                  return (
                    <button
                      key={algo.algorithm_code}
                      type="button"
                      disabled={disabled}
                      onClick={() => toggleAlgo(algo.algorithm_code)}
                      className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        disabled
                          ? "cursor-not-allowed border-brand-mist/40 bg-slate-50 opacity-50"
                          : checked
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
                        <span>{algo.name}</span>
                      </div>
                      <span className="font-mono text-[10px] text-brand-indigo">
                        {algo.algorithm_code}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Evaluation Metrics Multi-Select */}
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
                selectedAlgos.length < 2 ||
                selectedMetrics.length === 0 ||
                createMutation.isPending
              }
            >
              <Play className="h-4 w-4" />
              <span>
                {createMutation.isPending
                  ? "Starting Benchmark..."
                  : "Run Algorithm Comparison"}
              </span>
            </Button>
          </form>
        </Card>

        {/* Right Panel: Active Progress, Charts & History */}
        <div className="space-y-6 lg:col-span-2">
          {activeComparisonId && (
            <Card className="space-y-6 border-brand-indigo/40">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-brand-indigo">
                    Comparison Results & Telemetry
                  </span>
                  <h2 className="font-mono text-base font-bold text-brand-navy">
                    {activeComparisonId}
                  </h2>
                </div>

                {isRunning && (
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={cancelMutation.isPending}
                    onClick={() => cancelMutation.mutate(activeComparisonId)}
                  >
                    <StopCircle className="h-3.5 w-3.5" />
                    <span>Cancel Task</span>
                  </Button>
                )}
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
                  Fetching benchmark results...
                </div>
              )}

              {isCompleted && normalizedRows.length > 0 && (
                <>
                  {/* Comparative Bar Chart */}
                  <div className="rounded-xl border border-brand-mist/50 bg-white p-4">
                    <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-brand-navy">
                      Clustering Quality Indices Comparison (K = {nClusters})
                    </h3>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={normalizedRows}
                          margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#A9B5DF"
                            strokeOpacity={0.35}
                          />
                          <XAxis
                            dataKey="algorithm_code"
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
                          <Legend />
                          <Bar
                            dataKey="silhouette"
                            name="Silhouette (↑)"
                            fill="#2D336B"
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar
                            dataKey="davies_bouldin"
                            name="Davies-Bouldin (↓)"
                            fill="#7886C7"
                            radius={[4, 4, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Detailed Metrics Matrix Table */}
                  <div className="overflow-x-auto rounded-xl border border-brand-mist/50">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                          <th className="px-4 py-2.5 font-semibold">
                            Algorithm
                          </th>
                          <th className="px-4 py-2.5 font-semibold">
                            Hard MSSC (↓)
                          </th>
                          <th className="px-4 py-2.5 font-semibold">
                            Silhouette (↑)
                          </th>
                          <th className="px-4 py-2.5 font-semibold">
                            Davies-Bouldin (↓)
                          </th>
                          <th className="px-4 py-2.5 font-semibold">
                            ARI (↑)
                          </th>
                          <th className="px-4 py-2.5 font-semibold">
                            Iterations
                          </th>
                          <th className="px-4 py-2.5 font-semibold">
                            Runtime (s)
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-brand-mist/30 bg-white">
                        {normalizedRows.map((r) => {
                          const isWinner =
                            bestSilhouetteAlgo === r.algorithm_code;
                          return (
                            <tr
                              key={r.algorithm_code}
                              className={
                                isWinner ? "bg-emerald-50/40" : undefined
                              }
                            >
                              <td className="px-4 py-2.5">
                                <div className="flex items-center gap-1.5 font-mono font-bold text-brand-navy">
                                  <span>{r.algorithm_code}</span>
                                  {isWinner && (
                                    <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                                      <Trophy className="h-3 w-3" /> Best
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-2.5 font-mono text-brand-navy">
                                {formatNumber(r.mssc, 4)}
                              </td>
                              <td className="px-4 py-2.5 font-mono font-semibold text-emerald-700">
                                {formatNumber(r.silhouette, 4)}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-brand-navy">
                                {formatNumber(r.davies_bouldin, 4)}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-brand-navy">
                                {r.ari !== null && r.ari !== undefined
                                  ? formatNumber(r.ari, 4)
                                  : "N/A"}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-brand-navy">
                                {r.iterations ?? "—"}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-brand-indigo">
                                {formatNumber(r.runtime_seconds, 3)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </Card>
          )}

          {/* Historical Algorithm Comparisons */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-brand-indigo" />
                <h2 className="text-base font-bold text-brand-navy">
                  Benchmark History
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
                Loading benchmark history...
              </p>
            ) : historyList.length === 0 ? (
              <p className="text-xs text-brand-indigo">
                No algorithm comparison runs recorded yet. Configure at least two algorithms on the left to start benchmarking.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-brand-mist/50">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                      <th className="px-4 py-2.5 font-semibold">ID / Name</th>
                      <th className="px-4 py-2.5 font-semibold">Dataset</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                      <th className="px-4 py-2.5 text-right font-semibold">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-mist/30 bg-white">
                    {historyList.map((item) => (
                      <tr
                        key={item.comparison_id}
                        className="hover:bg-brand-canvas/40"
                      >
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-brand-navy">
                            {item.name}
                          </p>
                          <p className="font-mono text-[11px] text-brand-indigo">
                            {item.comparison_id}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-brand-indigo">
                          {item.dataset_id}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Button
                            size="sm"
                            variant={
                              activeComparisonId === item.comparison_id
                                ? "primary"
                                : "outline"
                            }
                            onClick={() =>
                              setActiveComparisonId(item.comparison_id)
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