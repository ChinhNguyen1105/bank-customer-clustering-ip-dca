"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import {
  Activity,
  Award,
  Calculator,
  CheckCircle2,
  Layers,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatNumber } from "@/lib/utils";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import {
  useExperimentList,
  useExperimentResults,
} from "@/features/experiments/hooks/useExperiments";
import {
  useExperimentEvaluations,
  useRunEvaluation,
} from "../hooks/useEvaluation";
import { ClusterVisualizationsPanel } from "./ClusterVisualizationsPanel";
import { ExperimentComparisonPanel } from "./ExperimentComparisonPanel";

export function EvaluationPage() {
  const {
    activeDatasetId,
    activeExperimentId,
    setActiveExperimentId,
  } = useWorkspaceStore();

  const { data: experimentsRes } = useExperimentList({
    page: 1,
    page_size: 50,
    dataset_id: activeDatasetId || undefined,
  });

  const completedExperiments = (experimentsRes?.data ?? []).filter(
    (e) => e.status === "COMPLETED"
  );

  // Auto-select latest completed experiment if none selected
  useEffect(() => {
    if (!activeExperimentId && completedExperiments.length > 0) {
      setActiveExperimentId(completedExperiments[0].experiment_id);
    }
  }, [activeExperimentId, completedExperiments, setActiveExperimentId]);

  const { data: expResults } = useExperimentResults(
    activeExperimentId,
    Boolean(activeExperimentId)
  );

  const {
    data: evalMetrics,
    isLoading: evalLoading,
  } = useExperimentEvaluations(activeExperimentId);

  const runEvalMutation = useRunEvaluation(activeExperimentId ?? "");

  const silhouette =
    evalMetrics?.silhouette_score ?? evalMetrics?.metrics?.silhouette_score ?? null;
  const daviesBouldin =
    evalMetrics?.davies_bouldin_index ??
    evalMetrics?.metrics?.davies_bouldin_index ??
    null;
  const calinski =
    evalMetrics?.calinski_harabasz_index ??
    evalMetrics?.metrics?.calinski_harabasz_index ??
    null;
  const msscVal =
    evalMetrics?.mssc ??
    expResults?.mssc ??
    expResults?.best_objective ??
    null;
  const ariVal =
    evalMetrics?.adjusted_rand_index ??
    evalMetrics?.ari ??
    evalMetrics?.metrics?.adjusted_rand_index ??
    null;
  const nmiVal =
    evalMetrics?.normalized_mutual_info ??
    evalMetrics?.nmi ??
    evalMetrics?.metrics?.normalized_mutual_info ??
    null;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Clustering Evaluation & Visualization"
        description="Compute internal & external validity indices, inspect 2D projections, and profile customer segments."
        badge="UC17–UC26, UC48"
      />

      {/* Experiment Selector & Compute Action Bar */}
      <Card>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-canvas text-brand-navy">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-indigo">
                Evaluated Experiment Context
              </p>
              <p className="text-sm font-bold text-brand-navy">
                {activeExperimentId
                  ? `Experiment ID: ${activeExperimentId}`
                  : "Select a completed IP-DCA experiment"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={activeExperimentId ?? ""}
              onChange={(e) => setActiveExperimentId(e.target.value || null)}
              className="h-10 min-w-[260px] rounded-lg border border-brand-mist bg-white px-3 text-xs font-medium text-brand-navy focus:border-brand-indigo focus:outline-none"
            >
              <option value="">-- Choose Completed Experiment --</option>
              {completedExperiments.map((exp) => (
                <option key={exp.experiment_id} value={exp.experiment_id}>
                  {exp.name} ({exp.experiment_id} • {exp.dataset_id})
                </option>
              ))}
            </select>

            {activeExperimentId && (
              <Button
                size="sm"
                disabled={runEvalMutation.isPending}
                onClick={() =>
                  runEvalMutation.mutate({ include_external: true })
                }
              >
                <Calculator className="h-4 w-4" />
                <span>
                  {runEvalMutation.isPending
                    ? "Computing Metrics..."
                    : "Compute / Refresh Metrics (UC17–UC21)"}
                </span>
              </Button>
            )}
          </div>
        </div>
      </Card>

      {!activeExperimentId ? (
        <Card>
          <div className="py-12 text-center">
            <Activity className="mx-auto h-8 w-8 text-brand-indigo" />
            <p className="mt-3 text-sm font-semibold text-brand-navy">
              No Completed Experiment Selected
            </p>
            <p className="mt-1 text-xs text-brand-indigo">
              Run and complete an IP-DCA experiment first on the{" "}
              <Link href="/experiments" className="font-semibold text-brand-navy underline">
                Experiments page
              </Link>
              .
            </p>
          </div>
        </Card>
      ) : (
        <>
          {runEvalMutation.error && (
            <ErrorAlert
              error={runEvalMutation.error}
              title="Evaluation Computation Failed"
            />
          )}

          {!evalLoading && !evalMetrics && (
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 sm:flex-row sm:items-center">
              <span>
                No evaluation report generated for <strong>{activeExperimentId}</strong> yet. Click{" "}
                <strong>Compute / Refresh Metrics</strong> to calculate Silhouette, Davies-Bouldin, and Calinski-Harabasz indices.
              </span>
              <Button
                size="sm"
                disabled={runEvalMutation.isPending}
                onClick={() => runEvalMutation.mutate({ include_external: true })}
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>{runEvalMutation.isPending ? "Computing..." : "Compute Now"}</span>
              </Button>
            </div>
          )}

          {/* Internal & External Quality Metrics Grid (UC17 - UC21) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-brand-indigo">
                <span>Silhouette Score (UC17)</span>
                <Sparkles className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="font-mono text-2xl font-bold text-brand-navy">
                {evalLoading ? "..." : formatNumber(silhouette, 4)}
              </p>
              <p className="text-[11px] text-brand-navy/70">
                Range [-1, 1] • Higher = better cohesion & separation
              </p>
            </Card>

            <Card className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-brand-indigo">
                <span>Davies-Bouldin Index (UC18)</span>
                <Activity className="h-4 w-4 text-brand-indigo" />
              </div>
              <p className="font-mono text-2xl font-bold text-brand-navy">
                {evalLoading ? "..." : formatNumber(daviesBouldin, 4)}
              </p>
              <p className="text-[11px] text-brand-navy/70">
                Lower (→ 0) = tighter, more distinct clusters
              </p>
            </Card>

            <Card className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-brand-indigo">
                <span>Calinski-Harabasz (UC19)</span>
                <Award className="h-4 w-4 text-brand-navy" />
              </div>
              <p className="font-mono text-2xl font-bold text-brand-navy">
                {evalLoading ? "..." : formatNumber(calinski, 2)}
              </p>
              <p className="text-[11px] text-brand-navy/70">
                Higher = stronger between-cluster dispersion ratio
              </p>
            </Card>

            <Card className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-brand-indigo">
                <span>MSSC / Inertia (UC20)</span>
                <CheckCircle2 className="h-4 w-4 text-brand-navy" />
              </div>
              <p className="font-mono text-2xl font-bold text-brand-navy">
                {formatNumber(msscVal, 4)}
              </p>
              <p className="text-[11px] text-brand-navy/70">
                Minimized sum-of-squares objective by IP-DCA
              </p>
            </Card>
          </div>

          {/* External Ground-Truth Validation Banner (UC21) */}
          {(ariVal !== null || nmiVal !== null) && (
            <Card className="border-emerald-200 bg-emerald-50/50">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                    External Ground-Truth Alignment (UC21)
                  </span>
                  <p className="mt-0.5 text-xs text-emerald-900">
                    Dataset contains ground-truth target labels; external agreement indices are computed below.
                  </p>
                </div>
                <div className="flex items-center gap-6">
                  <div>
                    <span className="text-[11px] font-medium text-emerald-700">
                      Adjusted Rand Index (ARI)
                    </span>
                    <p className="font-mono text-lg font-bold text-emerald-950">
                      {formatNumber(ariVal, 4)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-emerald-700">
                      Normalized Mutual Info (NMI)
                    </span>
                    <p className="font-mono text-lg font-bold text-emerald-950">
                      {formatNumber(nmiVal, 4)}
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Visual Analytics Suite (UC22 - UC25, UC48) */}
          <ClusterVisualizationsPanel experimentId={activeExperimentId} />

          {/* Multi-Experiment Comparison (UC26) */}
          <ExperimentComparisonPanel completedExperiments={completedExperiments} />
        </>
      )}
    </div>
  );
}
