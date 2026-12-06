"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CheckCircle2, PlayCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { formatNumber } from "@/lib/utils";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import {
  useElbowChart,
  useElbowResults,
  useSelectOptimalK,
} from "../hooks/useElbow";
import { ElbowPointItem } from "../types/elbow.types";

interface ElbowResultsPanelProps {
  elbowSearchId: string;
  isCompleted: boolean;
}

export function ElbowResultsPanel({
  elbowSearchId,
  isCompleted,
}: ElbowResultsPanelProps) {
  const router = useRouter();
  const { setSelectedOptimalK } = useWorkspaceStore();
  const [chosenK, setChosenK] = useState<number | null>(null);
  const [confirmBanner, setConfirmBanner] = useState<string | null>(null);

  const {
    data: results,
    isLoading,
    error,
    refetch,
  } = useElbowResults(elbowSearchId, isCompleted);

  const { data: chartData } = useElbowChart(elbowSearchId, isCompleted);
  const selectKMutation = useSelectOptimalK(elbowSearchId);

  const recommendedK =
    results?.estimated_k ?? results?.recommended_k ?? chartData?.recommended_k ?? null;

  // Normalize points across possible backend schemas (points | results | k_values + mssc_values)
  const enrichedPoints: ElbowPointItem[] = useMemo(() => {
    let rawPoints: ElbowPointItem[] = [];

    if (Array.isArray(results?.points) && results.points.length > 0) {
      rawPoints = results.points;
    } else if (Array.isArray(results?.results) && results.results.length > 0) {
      rawPoints = results.results;
    } else if (Array.isArray(chartData?.points) && chartData.points.length > 0) {
      rawPoints = chartData.points;
    } else if (
      Array.isArray(chartData?.k_values) &&
      Array.isArray(chartData?.mssc_values)
    ) {
      rawPoints = chartData.k_values.map((kVal, idx) => ({
        k: kVal,
        mssc: Number(chartData.mssc_values?.[idx] ?? 0),
      }));
    } else if (
      Array.isArray(results?.k_values) &&
      Array.isArray(results?.mssc_values)
    ) {
      rawPoints = results.k_values.map((kVal, idx) => ({
        k: kVal,
        mssc: Number(results.mssc_values?.[idx] ?? 0),
      }));
    }

    const sorted = [...rawPoints].sort((a, b) => a.k - b.k);

    return sorted.map((pt, idx) => {
      const currentMssc = Number(
        pt.mssc ?? pt.hard_mssc ?? pt.objective_value ?? 0
      );
      const prevMssc =
        idx > 0
          ? Number(
              sorted[idx - 1].mssc ??
                sorted[idx - 1].hard_mssc ??
                sorted[idx - 1].objective_value ??
                0
            )
          : null;

      const dropPct =
        pt.relative_drop_pct !== undefined && pt.relative_drop_pct !== null
          ? pt.relative_drop_pct
          : prevMssc && prevMssc > 0
          ? ((prevMssc - currentMssc) / prevMssc) * 100
          : null;

      return {
        ...pt,
        mssc: currentMssc,
        relative_drop_pct: dropPct,
      };
    });
  }, [results, chartData]);

  useEffect(() => {
    if (results?.selected_k) {
      setChosenK(results.selected_k);
    } else if (recommendedK) {
      setChosenK(recommendedK);
    } else if (enrichedPoints.length > 0 && chosenK === null) {
      setChosenK(enrichedPoints[0].k);
    }
  }, [results?.selected_k, recommendedK, enrichedPoints, chosenK]);

  if (!isCompleted) {
    return (
      <div className="rounded-xl border border-dashed border-brand-mist py-10 text-center text-xs text-brand-indigo">
        Elbow curve and recommended K will render automatically once status reaches{" "}
        <strong>COMPLETED</strong>.
      </div>
    );
  }

  if (error) {
    return (
      <ErrorAlert
        error={error}
        title="Failed to Load Elbow Search Results"
        onRetry={() => refetch()}
      />
    );
  }

  if (isLoading || !results) {
    return (
      <div className="py-10 text-center text-xs text-brand-indigo">
        Loading Elbow curve points...
      </div>
    );
  }

  const handleConfirmK = async () => {
    if (!chosenK) return;
    setConfirmBanner(null);
    await selectKMutation.mutateAsync(chosenK);
    setSelectedOptimalK(chosenK);
    setConfirmBanner(
      `Optimal cluster count K = ${chosenK} confirmed and saved to workspace.`
    );
  };

  const handleProceedToExperiment = () => {
    if (chosenK) {
      setSelectedOptimalK(chosenK);
    }
    router.push("/experiments");
  };

  return (
    <div className="space-y-6">
      {/* Recommendation & Optimal K Confirmation Card (UC16) */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-brand-indigo/40 bg-brand-canvas/60 p-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-indigo">
            <Sparkles className="h-4 w-4" />
            <span>Optimal K Selection (UC16)</span>
          </div>
          <p className="text-sm font-bold text-brand-navy">
            Recommended K ={" "}
            <span className="font-mono text-base text-brand-indigo">
              {recommendedK ?? "—"}
            </span>
            {results.selected_k ? (
              <span className="ml-2 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                Confirmed K = {results.selected_k}
              </span>
            ) : null}
          </p>
          {results.recommendation_reason && (
            <p className="text-xs text-brand-navy/75">
              {results.recommendation_reason}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={chosenK ?? ""}
            onChange={(e) => setChosenK(Number(e.target.value))}
            className="h-9 rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs font-semibold text-brand-navy"
          >
            {enrichedPoints.map((pt) => (
              <option key={pt.k} value={pt.k}>
                K = {pt.k} {pt.k === recommendedK ? "(Recommended)" : ""}
              </option>
            ))}
          </select>

          <Button
            size="sm"
            variant="outline"
            disabled={!chosenK || selectKMutation.isPending}
            onClick={handleConfirmK}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{selectKMutation.isPending ? "Saving..." : "Confirm K"}</span>
          </Button>

          <Button size="sm" onClick={handleProceedToExperiment}>
            <PlayCircle className="h-3.5 w-3.5" />
            <span>Run IP-DCA (K={chosenK ?? recommendedK ?? ""})</span>
          </Button>
        </div>
      </div>

      {selectKMutation.error && (
        <ErrorAlert error={selectKMutation.error} title="Failed to Confirm K" />
      )}

      {confirmBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{confirmBanner}</span>
        </div>
      )}

      {/* Interactive Recharts Elbow Curve (UC15) */}
      <div className="rounded-xl border border-brand-mist/50 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-brand-navy">
              MSSC Objective vs. Number of Clusters (K)
            </h3>
            <p className="text-xs text-brand-indigo">
              Inflection point where marginal MSSC reduction diminishes indicates optimal segmentation granularity.
            </p>
          </div>
          {recommendedK && (
            <span className="rounded-md bg-brand-navy px-2.5 py-1 font-mono text-xs font-semibold text-white">
              Elbow K = {recommendedK}
            </span>
          )}
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={enrichedPoints}
              margin={{ top: 16, right: 24, left: 12, bottom: 16 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#A9B5DF"
                strokeOpacity={0.4}
              />
              <XAxis
                dataKey="k"
                tick={{ fill: "#2D336B", fontSize: 12 }}
                axisLine={{ stroke: "#A9B5DF" }}
                label={{
                  value: "Number of Clusters (K)",
                  position: "insideBottom",
                  offset: -8,
                  fill: "#2D336B",
                  fontSize: 12,
                }}
              />
              <YAxis
                tick={{ fill: "#2D336B", fontSize: 12 }}
                axisLine={{ stroke: "#A9B5DF" }}
                width={75}
                tickFormatter={(val) => formatNumber(Number(val), 1)}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "#A9B5DF",
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: "#2D336B",
                }}
                formatter={(value: unknown) => [
                  formatNumber(Number(value), 4),
                  "MSSC",
                ]}
                labelFormatter={(label) => `Clusters K = ${label}`}
              />
              {recommendedK && (
                <ReferenceLine
                  x={recommendedK}
                  stroke="#2D336B"
                  strokeDasharray="4 4"
                  label={{
                    value: `Optimal K=${recommendedK}`,
                    position: "top",
                    fill: "#2D336B",
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                />
              )}
              <Line
                type="monotone"
                dataKey="mssc"
                name="MSSC Objective"
                stroke="#2D336B"
                strokeWidth={2.5}
                dot={{
                  r: 5,
                  fill: "#7886C7",
                  stroke: "#2D336B",
                  strokeWidth: 2,
                }}
                activeDot={{ r: 7, fill: "#2D336B" }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Metrics Breakdown Table */}
      <div className="overflow-x-auto rounded-xl border border-brand-mist/50 bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
              <th className="px-4 py-2.5 font-semibold">K</th>
              <th className="px-4 py-2.5 font-semibold">MSSC Objective</th>
              <th className="px-4 py-2.5 font-semibold">MSSC Reduction (%)</th>
              <th className="px-4 py-2.5 font-semibold">Iterations</th>
              <th className="px-4 py-2.5 font-semibold">Runtime</th>
              <th className="px-4 py-2.5 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-mist/30">
            {enrichedPoints.map((pt) => {
              const isRec = pt.k === recommendedK;
              const isSel = pt.k === results.selected_k;
              return (
                <tr
                  key={pt.k}
                  className={
                    isSel || isRec
                      ? "bg-brand-mist/20 font-medium"
                      : "hover:bg-brand-canvas/40"
                  }
                >
                  <td className="px-4 py-2.5 font-mono font-bold text-brand-navy">
                    K = {pt.k}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-brand-navy">
                    {formatNumber(pt.mssc, 4)}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-brand-indigo">
                    {pt.relative_drop_pct !== null &&
                    pt.relative_drop_pct !== undefined
                      ? `-${formatNumber(pt.relative_drop_pct, 2)}%`
                      : "Baseline"}
                  </td>
                  <td className="px-4 py-2.5 font-mono">
                    {pt.iterations ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 font-mono">
                    {pt.runtime_seconds !== undefined &&
                    pt.runtime_seconds !== null
                      ? `${formatNumber(pt.runtime_seconds, 2)} s`
                      : pt.execution_time_ms !== undefined &&
                        pt.execution_time_ms !== null
                      ? `${formatNumber(pt.execution_time_ms, 0)} ms`
                      : "—"}
                  </td>
                  <td className="px-4 py-2.5">
                    {isSel ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                        Confirmed Optimal
                      </span>
                    ) : isRec ? (
                      <span className="rounded-full bg-brand-navy px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        Elbow Recommended
                      </span>
                    ) : (
                      <span className="text-brand-indigo">Evaluated</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}