"use client";

import React, { useState } from "react";
import { AlertTriangle, GitCompare, Play } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { formatNumber } from "@/lib/utils";
import { Experiment } from "@/features/experiments/types/experiment.types";
import { useCompareExperiments } from "../hooks/useEvaluation";

interface ExperimentComparisonPanelProps {
  completedExperiments: Experiment[];
}

export function ExperimentComparisonPanel({
  completedExperiments,
}: ExperimentComparisonPanelProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const compareMutation = useCompareExperiments();

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCompare = () => {
    if (selectedIds.length < 2) return;
    compareMutation.mutate({
      experiment_ids: selectedIds,
      metrics: ["SILHOUETTE", "DAVIES_BOULDIN", "MSSC", "HARD_MSSC", "RUNTIME"],
    });
  };

  const rows =
    compareMutation.data?.experiments ??
    compareMutation.data?.comparison ??
    [];

  const datasetWarning = compareMutation.data?.dataset_comparison?.warning;

  return (
    <Card className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <GitCompare className="h-5 w-5 text-brand-indigo" />
          <div>
            <h2 className="text-base font-bold text-brand-navy">
              Multi-Experiment Benchmark Comparison (UC26)
            </h2>
            <p className="text-xs text-brand-indigo">
              Select 2 or more completed runs to compare objective compactness and validity indices side-by-side.
            </p>
          </div>
        </div>

        <Button
          size="sm"
          disabled={selectedIds.length < 2 || compareMutation.isPending}
          onClick={handleCompare}
        >
          <Play className="h-3.5 w-3.5" />
          <span>
            {compareMutation.isPending
              ? "Comparing..."
              : `Compare Selected (${selectedIds.length})`}
          </span>
        </Button>
      </div>

      {/* Experiment Selector Pills */}
      {completedExperiments.length === 0 ? (
        <p className="text-xs text-brand-indigo">
          Complete at least 2 clustering experiments to enable cross-run comparison.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {completedExperiments.map((exp) => {
            const checked = selectedIds.includes(exp.experiment_id);
            const kVal = exp.configuration?.n_clusters ?? exp.n_clusters ?? "?";
            return (
              <button
                key={exp.experiment_id}
                type="button"
                onClick={() => toggleId(exp.experiment_id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  checked
                    ? "border-brand-navy bg-brand-navy text-white"
                    : "border-brand-mist bg-white text-brand-navy hover:border-brand-indigo"
                }`}
              >
                {exp.name} ({exp.experiment_id}, K={String(kVal)})
              </button>
            );
          })}
        </div>
      )}

      {compareMutation.error && (
        <ErrorAlert error={compareMutation.error} title="Comparison Error" />
      )}

      {datasetWarning && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>{datasetWarning}</span>
        </div>
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-brand-mist/50">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                <th className="px-4 py-2.5 font-semibold">Experiment</th>
                <th className="px-4 py-2.5 font-semibold">Dataset / K</th>
                <th className="px-4 py-2.5 font-semibold">Soft MSSC ↓</th>
                <th className="px-4 py-2.5 font-semibold">Hard MSSC ↓</th>
                <th className="px-4 py-2.5 font-semibold">Silhouette ↑</th>
                <th className="px-4 py-2.5 font-semibold">Davies-Bouldin ↓</th>
                <th className="px-4 py-2.5 font-semibold">Runtime (s)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-mist/30 bg-white">
              {rows.map((r) => {
                const matchedExp = completedExperiments.find(
                  (e) => e.experiment_id === r.experiment_id
                );
                const displayName = matchedExp?.name ?? r.name ?? r.experiment_id;
                const kVal =
                  r.n_clusters ??
                  matchedExp?.configuration?.n_clusters ??
                  matchedExp?.n_clusters ??
                  "—";
                const mssc = r.metrics?.MSSC ?? r.mssc ?? null;
                const hardMssc = r.metrics?.HARD_MSSC ?? r.hard_mssc ?? mssc;
                const silhouette =
                  r.metrics?.SILHOUETTE ?? r.silhouette_score ?? null;
                const daviesBouldin =
                  r.metrics?.DAVIES_BOULDIN ?? r.davies_bouldin_index ?? null;
                const runtime =
                  r.metrics?.RUNTIME ?? r.runtime_seconds ?? null;

                return (
                  <tr key={r.experiment_id} className="hover:bg-brand-canvas/40">
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-brand-navy">{displayName}</p>
                      <p className="font-mono text-[11px] text-brand-indigo">
                        {r.experiment_id} • {r.algorithm ?? r.algorithm_code ?? "IP_DCA"}
                      </p>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-brand-navy">
                      {r.dataset_id ?? matchedExp?.dataset_id ?? "—"} • K={String(kVal)}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-brand-navy">
                      {formatNumber(mssc, 4)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-brand-navy">
                      {formatNumber(hardMssc, 4)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-emerald-700">
                      {formatNumber(silhouette, 4)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-brand-indigo">
                      {formatNumber(daviesBouldin, 4)}
                    </td>
                    <td className="px-4 py-2.5 font-mono">
                      {formatNumber(runtime, 3)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
