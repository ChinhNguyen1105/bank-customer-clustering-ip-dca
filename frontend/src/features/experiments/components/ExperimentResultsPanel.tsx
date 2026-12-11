"use client";

import React, { useState } from "react";
import {
  Award,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Layers,
  Terminal,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { formatNumber } from "@/lib/utils";
import {
  useExperimentInitializations,
  useExperimentLogs,
  useExperimentResults,
  useExportExperiment,
} from "../hooks/useExperiments";

interface ExperimentResultsPanelProps {
  experimentId: string;
  isCompleted: boolean;
}

export function ExperimentResultsPanel({
  experimentId,
  isCompleted,
}: ExperimentResultsPanelProps) {
  const [subTab, setSubTab] = useState<"summary" | "inits" | "logs">("summary");
  const [logLevel, setLogLevel] = useState<string>("");
  const [exportBanner, setExportBanner] = useState<string | null>(null);

  const {
    data: results,
    isLoading: resultsLoading,
    error: resultsError,
  } = useExperimentResults(experimentId, isCompleted);

  const { data: initializations } = useExperimentInitializations(
    experimentId,
    isCompleted
  );

  const { data: logsResponse } = useExperimentLogs(
    experimentId,
    {
      page: 1,
      page_size: 50,
    },
    subTab === "logs"
  );

  const displayedLogs = React.useMemo(() => {
    const rawLogs = logsResponse?.data ?? [];
    if (!logLevel) return rawLogs;
    return rawLogs.filter(
      (item) => String(item.level ?? "INFO").toUpperCase() === logLevel.toUpperCase()
    );
  }, [logsResponse?.data, logLevel]);

  const exportMutation = useExportExperiment(experimentId);

  const handleExport = async (format: "CSV" | "JSON") => {
    setExportBanner(null);
    const res = await exportMutation.mutateAsync({
      format,
      include: [
        "CLUSTER_LABELS",
        "CLUSTER_CENTERS",
        "METRICS",
        "CONFIGURATION",
      ],
    });
    if (res.download_url) {
      const base =
        process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/api\/ip-dca$/, "") ||
        "http://localhost:8000";
      const fullUrl = res.download_url.startsWith("http")
        ? res.download_url
        : `${base}${res.download_url}`;
      window.open(fullUrl, "_blank");
      return;
    }
    setExportBanner(
      `Export ${format} generated (${res.export_id ?? "registered"}) — download it from the Artifacts page.`
    );
  };

  const clusterSizesEntries = Object.entries(results?.cluster_sizes ?? {});
  const totalAssigned = clusterSizesEntries.reduce(
    (sum, [, count]) => sum + Number(count ?? 0),
    0
  );

  const matrixCenters = results?.centers ?? results?.centroids ?? [];
  const selectedInit = initializations?.find((i) => i.is_selected || i.is_best);

  return (
    <div className="space-y-6">
      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-mist/45 pb-3">
        <div className="flex rounded-xl border border-brand-mist/60 bg-brand-canvas p-1">
          <button
            type="button"
            onClick={() => setSubTab("summary")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              subTab === "summary"
                ? "bg-brand-navy text-white"
                : "text-brand-navy/75 hover:text-brand-navy"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Results & Centroids (UC27)</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("inits")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              subTab === "inits"
                ? "bg-brand-navy text-white"
                : "text-brand-navy/75 hover:text-brand-navy"
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            <span>Multi-Init Runs (UC29)</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("logs")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              subTab === "logs"
                ? "bg-brand-navy text-white"
                : "text-brand-navy/75 hover:text-brand-navy"
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>Execution Logs (UC30)</span>
          </button>
        </div>

        {/* Export Actions (UC32) */}
        {isCompleted && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={exportMutation.isPending}
              onClick={() => handleExport("CSV")}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={exportMutation.isPending}
              onClick={() => handleExport("JSON")}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </Button>
          </div>
        )}
      </div>

      {exportBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{exportBanner}</span>
        </div>
      )}

      {exportMutation.error && (
        <ErrorAlert error={exportMutation.error} title="Export Error" />
      )}

      {/* TAB 1: SUMMARY & CENTROIDS */}
      {subTab === "summary" && (
        <>
          {!isCompleted ? (
            <div className="rounded-xl border border-dashed border-brand-mist py-10 text-center text-xs text-brand-indigo">
              Results and centroids will appear automatically once the experiment status reaches <strong>COMPLETED</strong>.
            </div>
          ) : resultsError ? (
            <ErrorAlert error={resultsError} title="Failed to Load Results" />
          ) : resultsLoading || !results ? (
            <div className="py-8 text-center text-xs text-brand-indigo">
              Loading IP-DCA optimization results...
            </div>
          ) : (
            <div className="space-y-6">
              {/* Primary IP-DCA Optimization KPIs */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-xl border border-brand-mist/50 bg-brand-canvas/50 p-4">
                  <p className="text-xs text-brand-indigo">MSSC Objective</p>
                  <p className="mt-1 font-mono text-lg font-bold text-brand-navy">
                    {formatNumber(results.mssc ?? results.best_objective, 4)}
                  </p>
                </div>
                <div className="rounded-xl border border-brand-mist/50 bg-brand-canvas/50 p-4">
                  <p className="text-xs text-brand-indigo">Hard MSSC</p>
                  <p className="mt-1 font-mono text-lg font-bold text-brand-navy">
                    {formatNumber(results.hard_mssc, 4)}
                  </p>
                </div>
                <div className="rounded-xl border border-brand-mist/50 bg-brand-canvas/50 p-4">
                  <p className="text-xs text-brand-indigo">Penalized Objective</p>
                  <p className="mt-1 font-mono text-lg font-bold text-brand-navy">
                    {formatNumber(results.penalized_objective, 4)}
                  </p>
                </div>
                <div className="rounded-xl border border-brand-mist/50 bg-brand-canvas/50 p-4">
                  <p className="text-xs text-brand-indigo">Actual Clusters (K)</p>
                  <p className="mt-1 font-mono text-lg font-bold text-brand-navy">
                    {results.actual_cluster_count ?? matrixCenters.length}
                  </p>
                </div>
              </div>

              {/* Secondary Solver Diagnostics */}
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-brand-mist/45 bg-white p-4 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-brand-indigo">Iterations</span>
                  <p className="mt-0.5 font-mono font-bold text-brand-navy">
                    {results.iterations}
                  </p>
                </div>
                <div>
                  <span className="text-brand-indigo">Penalty / Norm. Penalty</span>
                  <p className="mt-0.5 font-mono font-bold text-brand-navy">
                    {formatNumber(results.penalty, 4)} ({formatNumber(results.normalized_penalty, 6)})
                  </p>
                </div>
                <div>
                  <span className="text-brand-indigo">Penalty Parameter (ρ)</span>
                  <p className="mt-0.5 font-mono font-bold text-brand-navy">
                    {formatNumber(results.rho, 2)} ({results.rho_reduction_steps ?? 0} steps)
                  </p>
                </div>
                <div>
                  <span className="text-brand-indigo">Selected Init</span>
                  <p className="mt-0.5 font-mono font-bold text-brand-navy">
                    #{selectedInit?.initialization_index ?? selectedInit?.init_index ?? results.best_init_index ?? "—"}
                  </p>
                </div>
              </div>

              {/* Cluster Size Distribution */}
              {clusterSizesEntries.length > 0 && (
                <div className="rounded-xl border border-brand-mist/50 bg-white p-4">
                  <p className="mb-3 text-xs font-bold uppercase tracking-wider text-brand-navy">
                    Cluster Sample Distribution
                  </p>
                  <div className="space-y-2.5">
                    {clusterSizesEntries.map(([label, count]) => {
                      const numCount = Number(count ?? 0);
                      const pct = totalAssigned > 0 ? (numCount / totalAssigned) * 100 : 0;
                      return (
                        <div key={label} className="space-y-1 text-xs">
                          <div className="flex justify-between font-medium">
                            <span className="text-brand-navy">Cluster {label}</span>
                            <span className="font-mono text-brand-indigo">
                              {numCount.toLocaleString()} customers ({pct.toFixed(1)}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-brand-canvas">
                            <div
                              className="h-full rounded-full bg-brand-navy"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Cluster Centers Matrix */}
              {Array.isArray(matrixCenters) && matrixCenters.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-brand-mist/50 bg-white">
                  <div className="border-b border-brand-mist/45 bg-brand-canvas/60 px-4 py-2.5 text-xs font-semibold text-brand-navy">
                    Final Cluster Centers Matrix ({matrixCenters.length} clusters × {matrixCenters[0].length} features)
                  </div>
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-brand-mist/45 text-brand-indigo">
                        <th className="sticky left-0 bg-brand-canvas/90 px-4 py-2 font-semibold">
                          Cluster
                        </th>
                        {matrixCenters[0].map((_, dimIdx) => (
                          <th key={dimIdx} className="whitespace-nowrap px-3 py-2 font-mono font-semibold">
                            {results.feature_names?.[dimIdx] ?? `F_${dimIdx + 1}`}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-mist/30">
                      {matrixCenters.map((centroid, kIdx) => (
                        <tr key={kIdx} className="hover:bg-brand-canvas/40">
                          <td className="sticky left-0 bg-white px-4 py-2 font-semibold text-brand-navy">
                            Cluster {kIdx}
                          </td>
                          {centroid.map((val, dIdx) => (
                            <td key={dIdx} className="px-3 py-2 font-mono text-brand-navy">
                              {formatNumber(val, 4)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* TAB 2: MULTI-INIT RUNS (UC29) */}
      {subTab === "inits" && (
        <div className="overflow-x-auto rounded-xl border border-brand-mist/50 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                <th className="px-4 py-2.5 font-semibold">Init #</th>
                <th className="px-4 py-2.5 font-semibold">Method</th>
                <th className="px-4 py-2.5 font-semibold">Penalized Obj</th>
                <th className="px-4 py-2.5 font-semibold">MSSC</th>
                <th className="px-4 py-2.5 font-semibold">Iterations</th>
                <th className="px-4 py-2.5 font-semibold">Runtime</th>
                <th className="px-4 py-2.5 font-semibold">Selection</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-mist/30">
              {!initializations || initializations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-brand-indigo">
                    No multi-initialization records available yet.
                  </td>
                </tr>
              ) : (
                initializations.map((init, idx) => {
                  const initNum = init.initialization_index ?? init.init_index ?? idx + 1;
                  const isChosen = Boolean(init.is_selected ?? init.is_best);
                  return (
                    <tr
                      key={initNum}
                      className={isChosen ? "bg-emerald-50/50" : "hover:bg-brand-canvas/40"}
                    >
                      <td className="px-4 py-2.5 font-mono font-semibold text-brand-navy">
                        #{initNum}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-brand-indigo">
                        {init.initialization_method ?? "KMEANS++_VNS"}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-brand-navy">
                        {formatNumber(init.objective_value, 4)}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-brand-navy">
                        {formatNumber(init.mssc ?? init.objective_value, 4)}
                      </td>
                      <td className="px-4 py-2.5 font-mono">{init.iterations}</td>
                      <td className="px-4 py-2.5 font-mono">
                        {init.runtime_seconds !== undefined
                          ? `${formatNumber(init.runtime_seconds, 3)} s`
                          : `${formatNumber(init.execution_time_ms, 1)} ms`}
                      </td>
                      <td className="px-4 py-2.5">
                        {isChosen ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            Selected Best
                          </span>
                        ) : (
                          <span className="text-brand-indigo">Candidate</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: EXECUTION LOGS (UC30) */}
      {subTab === "logs" && (
        <div className="space-y-3">
          <div className="flex items-center justify-end gap-2 text-xs">
            <span className="text-brand-indigo">Filter Level:</span>
            <select
              value={logLevel}
              onChange={(e) => setLogLevel(e.target.value)}
              className="h-8 rounded-lg border border-brand-mist bg-white px-2 text-xs text-brand-navy"
            >
              <option value="">ALL</option>
              <option value="INFO">INFO</option>
              <option value="WARNING">WARNING</option>
              <option value="ERROR">ERROR</option>
            </select>
          </div>

          <div className="max-h-80 overflow-y-auto rounded-xl border border-brand-navy/20 bg-brand-navy p-4 font-mono text-xs text-white">
            {displayedLogs.length === 0 ? (
              <p className="text-brand-mist">No execution logs emitted for this experiment.</p>
            ) : (
              <div className="space-y-1.5">
                {displayedLogs.map((log, idx) => {
                  const rawTime = log.created_at ?? log.timestamp;
                  const formattedTime = rawTime
                    ? new Date(rawTime).toLocaleTimeString()
                    : "--:--:--";
                  return (
                    <div key={log.log_id ?? log.id ?? idx} className="flex items-start gap-2.5">
                      <span className="shrink-0 text-brand-mist">
                        [{formattedTime}]
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 text-[10px] font-bold ${
                          log.level === "ERROR"
                            ? "bg-rose-500 text-white"
                            : log.level === "WARNING"
                            ? "bg-amber-400 text-brand-navy"
                            : "bg-brand-indigo text-white"
                        }`}
                      >
                        {log.level}
                      </span>
                      <span className="break-all text-white/95">{log.message}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}