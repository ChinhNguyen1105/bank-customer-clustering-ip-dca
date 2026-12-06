"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  Compass,
  GitCompare,
  Layers,
  ScatterChart as ScatterIcon,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatNumber } from "@/lib/utils";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import {
  useExperimentInitializations,
  useExperimentList,
  useExperimentResults,
} from "@/features/experiments/hooks/useExperiments";
import {
  useClusterCenters,
  useClusterDistribution,
  useLabelComparison,
  usePcaProjection,
} from "../hooks/useVisualization";

const CLUSTER_PALETTE = [
  "#2D336B", // Deep Navy
  "#7886C7", // Steel Indigo
  "#10B981", // Emerald
  "#F59E0B", // Amber
  "#EC4899", // Pink
  "#6366F1", // Violet
  "#14B8A6", // Teal
  "#F97316", // Orange
];

type StudioTab = "scatter" | "distribution" | "centroids" | "convergence" | "labels";

export function VisualizationStudioPage() {
  const { activeDatasetId } = useWorkspaceStore();
  const [selectedExpId, setSelectedExpId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<StudioTab>("scatter");
  const [dimensions, setDimensions] = useState<2 | 3>(2);
  const [sampleSize, setSampleSize] = useState<number>(1000);
  const [targetColumnInput, setTargetColumnInput] = useState<string>("");
  const [submittedTargetCol, setSubmittedTargetCol] = useState<string>("");

  const { data: expListRes, isLoading: expLoading } = useExperimentList({
    page: 1,
    page_size: 50,
    dataset_id: activeDatasetId || undefined,
    status: "COMPLETED",
  });

  const completedExperiments = expListRes?.data ?? [];

  useEffect(() => {
    if (completedExperiments.length > 0 && !selectedExpId) {
      setSelectedExpId(completedExperiments[0].experiment_id);
    }
  }, [completedExperiments, selectedExpId]);

  const { data: expResults } = useExperimentResults(
    selectedExpId,
    Boolean(selectedExpId)
  );

  const {
    data: pcaData,
    isLoading: pcaLoading,
    error: pcaError,
  } = usePcaProjection(
    selectedExpId,
    { dimensions, sample_size: sampleSize },
    Boolean(selectedExpId) && activeTab === "scatter"
  );

  const {
    data: distData,
    isLoading: distLoading,
    error: distError,
  } = useClusterDistribution(
    selectedExpId,
    Boolean(selectedExpId) && activeTab === "distribution"
  );

  const {
    data: centersData,
    isLoading: centersLoading,
    error: centersError,
  } = useClusterCenters(
    selectedExpId,
    Boolean(selectedExpId) && activeTab === "centroids"
  );

  const {
    data: initializationsData,
    isLoading: initLoading,
  } = useExperimentInitializations(
    selectedExpId,
    Boolean(selectedExpId) && activeTab === "convergence"
  );

  const {
    data: labelCompData,
    isLoading: labelLoading,
    error: labelError,
  } = useLabelComparison(
    selectedExpId,
    submittedTargetCol,
    Boolean(selectedExpId) && activeTab === "labels" && Boolean(submittedTargetCol)
  );

  // 1. Normalize PCA Scatter Data
  const scatterGroups = useMemo(() => {
    const pts = pcaData?.points ?? [];
    const byCluster = new Map<
      number,
      Array<{ x: number; y: number; z: number; id?: string | number }>
    >();

    for (const p of pts) {
      if (p.is_centroid) continue;
      const c = Number(p.cluster_label ?? p.cluster ?? 0);
      if (!byCluster.has(c)) byCluster.set(c, []);
      // Map z coordinate into visual point size [24..140] when dimensions === 3
      const zVal = p.z !== undefined ? Number(p.z) : 0;
      byCluster.get(c)!.push({
        x: Number(p.x),
        y: Number(p.y),
        z: zVal,
        id: p.id ?? p.sample_index,
      });
    }
    return Array.from(byCluster.entries()).sort((a, b) => a[0] - b[0]);
  }, [pcaData]);

  const varianceRatios =
    pcaData?.explained_variance_ratio ?? pcaData?.explained_variance ?? [];

  // 2. Normalize Cluster Distribution
  const normalizedDistribution = useMemo(() => {
    const rawList = (
      Array.isArray(distData)
        ? distData
        : Array.isArray(distData?.clusters)
        ? distData.clusters
        : []
    ) as Array<Record<string, unknown>>;

    if (rawList.length > 0) {
      const total = rawList.reduce(
        (s, c) => s + Number(c.sample_count ?? c.count ?? 0),
        0
      );
      return rawList.map((c, idx) => {
        const label = c.cluster_label ?? c.cluster ?? idx;
        const cnt = Number(c.sample_count ?? c.count ?? 0);
        return {
          name: `Cluster ${label}`,
          cluster: Number(label),
          count: cnt,
          percentage:
            c.percentage !== undefined && c.percentage !== null
              ? Number(c.percentage)
              : total > 0
              ? (cnt / total) * 100
              : 0,
        };
      });
    }

    const fallbackMap =
      (!Array.isArray(distData) && distData?.cluster_sizes) ||
      expResults?.cluster_sizes ||
      {};
    const entries = Object.entries(fallbackMap);
    const total = entries.reduce((s, [, v]) => s + Number(v ?? 0), 0);
    return entries.map(([k, v]) => ({
      name: `Cluster ${k}`,
      cluster: Number(k),
      count: Number(v ?? 0),
      percentage: total > 0 ? (Number(v ?? 0) / total) * 100 : 0,
    }));
  }, [distData, expResults?.cluster_sizes]);

  // 3. Normalize Centroid Profiles
  const { centroidChartRows, centroidClusterKeys } = useMemo(() => {
    if (Array.isArray(centersData) && centersData.length > 0) {
      const firstCenter = centersData[0].center;
      if (Array.isArray(firstCenter)) {
        const fNames =
          expResults?.feature_names ??
          firstCenter.map((_, idx) => `F_${idx + 1}`);
        const cKeys = centersData.map(
          (item, idx) => `Cluster_${item.cluster_label ?? item.cluster ?? idx}`
        );
        const rows = fNames.map((feat, fIdx) => {
          const r: Record<string, string | number> = { feature: feat };
          centersData.forEach((item, idx) => {
            const key = `Cluster_${item.cluster_label ?? item.cluster ?? idx}`;
            const vec = item.center as number[];
            r[key] = Number(vec[fIdx] ?? 0);
          });
          return r;
        });
        return { centroidChartRows: rows, centroidClusterKeys: cKeys };
      }

      if (firstCenter && typeof firstCenter === "object") {
        const fNames = Object.keys(firstCenter);
        const cKeys = centersData.map(
          (item, idx) => `Cluster_${item.cluster_label ?? item.cluster ?? idx}`
        );
        const rows = fNames.map((feat) => {
          const r: Record<string, string | number> = { feature: feat };
          centersData.forEach((item, idx) => {
            const key = `Cluster_${item.cluster_label ?? item.cluster ?? idx}`;
            const mapObj = item.center as Record<string, number>;
            r[key] = Number(mapObj[feat] ?? 0);
          });
          return r;
        });
        return { centroidChartRows: rows, centroidClusterKeys: cKeys };
      }
    }

    const matrix =
      (!Array.isArray(centersData) && centersData?.centroids) ||
      expResults?.centers ||
      expResults?.centroids ||
      [];
    if (matrix.length === 0) {
      return { centroidChartRows: [], centroidClusterKeys: [] };
    }
    const fNames =
      (!Array.isArray(centersData) && centersData?.feature_names) ||
      expResults?.feature_names ||
      matrix[0].map((_, idx) => `F_${idx + 1}`);
    const cKeys = matrix.map((_, idx) => `Cluster_${idx}`);
    const rows = fNames.map((feat, fIdx) => {
      const r: Record<string, string | number> = { feature: feat };
      matrix.forEach((vec, idx) => {
        r[`Cluster_${idx}`] = Number(vec[fIdx] ?? 0);
      });
      return r;
    });
    return { centroidChartRows: rows, centroidClusterKeys: cKeys };
  }, [centersData, expResults]);

  // 4. Normalize Convergence / Multi-Start Objective Trajectory
  const convergenceSeries = useMemo(() => {
    const list = Array.isArray(initializationsData) ? initializationsData : [];
    return list.map((item, idx) => ({
      run: `Init #${item.initialization_index ?? idx + 1}`,
      objective: Number(item.objective_value ?? 0),
      mssc: Number(item.mssc ?? 0),
      iterations: Number(item.iterations ?? 0),
      isSelected: Boolean(item.is_selected ?? item.is_best),
    }));
  }, [initializationsData]);

  // 5. Normalize Ground-Truth Label Cross-Tabulation
  const { labelStackRows, trueLabelKeys } = useMemo(() => {
    const items = labelCompData?.labels ?? [];
    if (items.length === 0) {
      return { labelStackRows: [], trueLabelKeys: [] };
    }
    const uniqueLabels = Array.from(new Set(items.map((i) => String(i.true_label))));
    const byCluster = new Map<number, Record<string, string | number>>();

    for (const item of items) {
      const c = Number(item.predicted_cluster);
      if (!byCluster.has(c)) {
        byCluster.set(c, { cluster: `Cluster ${c}` });
      }
      byCluster.get(c)![String(item.true_label)] = Number(item.count);
    }

    const rows = Array.from(byCluster.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, row]) => row);

    return { labelStackRows: rows, trueLabelKeys: uniqueLabels };
  }, [labelCompData]);

  const currentExp = completedExperiments.find(
    (e) => e.experiment_id === selectedExpId
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Visual Analytics Studio"
        description="Interactive multi-dimensional projection, segment distribution, centroid profiles, multi-start convergence, and ground-truth label diagnostics."
        badge="Visualization"
      />

      {/* Experiment Selector & Metadata Bar */}
      <Card className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="flex-1 space-y-1">
          <label className="block text-xs font-semibold text-brand-navy">
            Select Completed Clustering Experiment
          </label>
          <select
            value={selectedExpId}
            onChange={(e) => setSelectedExpId(e.target.value)}
            disabled={expLoading}
            className="h-9 w-full max-w-xl rounded-lg border border-brand-mist bg-white px-3 text-xs text-brand-navy focus:border-brand-indigo focus:outline-none"
          >
            {completedExperiments.length === 0 && (
              <option value="">-- No Completed Experiments Available --</option>
            )}
            {completedExperiments.map((exp) => (
              <option key={exp.experiment_id} value={exp.experiment_id}>
                {exp.name} ({exp.experiment_id} • {exp.dataset_id})
              </option>
            ))}
          </select>
        </div>

        {currentExp && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="rounded-lg border border-brand-mist/60 bg-brand-canvas px-3 py-1.5">
              <span className="text-brand-indigo">Algorithm: </span>
              <strong className="font-mono text-brand-navy">
                {currentExp.algorithm_code ?? "IP_DCA"}
              </strong>
            </div>
            <div className="rounded-lg border border-brand-mist/60 bg-brand-canvas px-3 py-1.5">
              <span className="text-brand-indigo">Dataset: </span>
              <strong className="font-mono text-brand-navy">
                {currentExp.dataset_id}
              </strong>
            </div>
            <StatusBadge status={currentExp.status} />
          </div>
        )}
      </Card>

      {/* Studio Mode Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-brand-mist/60 bg-brand-canvas p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab("scatter")}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            activeTab === "scatter"
              ? "bg-brand-navy text-white shadow-sm"
              : "text-brand-navy/75 hover:text-brand-navy"
          }`}
        >
          <ScatterIcon className="h-3.5 w-3.5" />
          <span>PCA Spatial Projection</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("distribution")}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            activeTab === "distribution"
              ? "bg-brand-navy text-white shadow-sm"
              : "text-brand-navy/75 hover:text-brand-navy"
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          <span>Cluster Distribution</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("centroids")}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            activeTab === "centroids"
              ? "bg-brand-navy text-white shadow-sm"
              : "text-brand-navy/75 hover:text-brand-navy"
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span>Centroid Feature Profiles</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("convergence")}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            activeTab === "convergence"
              ? "bg-brand-navy text-white shadow-sm"
              : "text-brand-navy/75 hover:text-brand-navy"
          }`}
        >
          <Activity className="h-3.5 w-3.5" />
          <span>Multi-Start Convergence</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("labels")}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            activeTab === "labels"
              ? "bg-brand-navy text-white shadow-sm"
              : "text-brand-navy/75 hover:text-brand-navy"
          }`}
        >
          <GitCompare className="h-3.5 w-3.5" />
          <span>Ground-Truth Label Comparison</span>
        </button>
      </div>

      {/* PANEL 1: PCA SPATIAL PROJECTION */}
      {activeTab === "scatter" && (
        <Card className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-brand-navy">
                PCA Cluster Embedding ({dimensions}D Projection)
              </h2>
              <p className="text-xs text-brand-indigo">
                Interactive projection of cluster geometry and inter-segment separation.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {varianceRatios.length >= 2 && (
                <span className="rounded-lg bg-brand-canvas px-2.5 py-1 font-mono font-semibold text-brand-navy">
                  Variance: PC1 {(varianceRatios[0] * 100).toFixed(1)}% • PC2{" "}
                  {(varianceRatios[1] * 100).toFixed(1)}%
                  {dimensions === 3 && varianceRatios[2] !== undefined
                    ? ` • PC3 ${(varianceRatios[2] * 100).toFixed(1)}%`
                    : ""}
                </span>
              )}

              <select
                value={dimensions}
                onChange={(e) => setDimensions(Number(e.target.value) as 2 | 3)}
                className="h-8 rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
              >
                <option value={2}>2D Scatter</option>
                <option value={3}>3D Depth Scatter</option>
              </select>

              <select
                value={sampleSize}
                onChange={(e) => setSampleSize(Number(e.target.value))}
                className="h-8 rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
              >
                <option value={500}>500 pts</option>
                <option value={1000}>1,000 pts</option>
                <option value={2500}>2,500 pts</option>
              </select>
            </div>
          </div>

          {pcaError ? (
            <ErrorAlert error={pcaError} title="PCA Projection Unavailable" />
          ) : pcaLoading ? (
            <div className="py-20 text-center text-xs text-brand-indigo">
              Computing PCA coordinates...
            </div>
          ) : scatterGroups.length === 0 ? (
            <div className="rounded-xl border border-dashed border-brand-mist py-16 text-center text-xs text-brand-indigo">
              No projection coordinates returned for this experiment.
            </div>
          ) : (
            <div className="h-96 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 16, right: 24, bottom: 24, left: 12 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#A9B5DF"
                    strokeOpacity={0.35}
                  />
                  <XAxis
                    type="number"
                    dataKey="x"
                    name="PC1"
                    tick={{ fill: "#2D336B", fontSize: 11 }}
                    label={{
                      value: "Principal Component 1",
                      position: "insideBottom",
                      offset: -12,
                      fill: "#2D336B",
                      fontSize: 11,
                    }}
                  />
                  <YAxis
                    type="number"
                    dataKey="y"
                    name="PC2"
                    tick={{ fill: "#2D336B", fontSize: 11 }}
                    label={{
                      value: "Principal Component 2",
                      angle: -90,
                      position: "insideLeft",
                      fill: "#2D336B",
                      fontSize: 11,
                    }}
                  />
                  <ZAxis
                    type="number"
                    dataKey="z"
                    range={dimensions === 3 ? [24, 140] : [36, 36]}
                    name="PC3"
                  />
                  <Tooltip
                    cursor={{ strokeDasharray: "3 3" }}
                    formatter={(val: unknown) => formatNumber(Number(val), 4)}
                    contentStyle={{
                      borderRadius: "10px",
                      borderColor: "#A9B5DF",
                      fontSize: "12px",
                    }}
                  />
                  <Legend verticalAlign="top" height={34} />
                  {scatterGroups.map(([clusterIdx, pts]) => (
                    <Scatter
                      key={`scatter-c-${clusterIdx}`}
                      name={`Cluster ${clusterIdx}`}
                      data={pts}
                      fill={CLUSTER_PALETTE[clusterIdx % CLUSTER_PALETTE.length]}
                    />
                  ))}
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      )}

      {/* PANEL 2: CLUSTER DISTRIBUTION */}
      {activeTab === "distribution" && (
        <Card className="space-y-5">
          <div>
            <h2 className="text-base font-bold text-brand-navy">
              Segment Size & Proportion Distribution
            </h2>
            <p className="text-xs text-brand-indigo">
              Sample counts and relative share across discovered clusters.
            </p>
          </div>

          {distError && normalizedDistribution.length === 0 ? (
            <ErrorAlert error={distError} title="Distribution Data Unavailable" />
          ) : distLoading && normalizedDistribution.length === 0 ? (
            <div className="py-16 text-center text-xs text-brand-indigo">
              Loading cluster distribution...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={normalizedDistribution}
                    margin={{ top: 12, right: 20, left: 10, bottom: 12 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#A9B5DF"
                      strokeOpacity={0.35}
                    />
                    <XAxis dataKey="name" tick={{ fill: "#2D336B", fontSize: 12 }} />
                    <YAxis tick={{ fill: "#2D336B", fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "10px",
                        borderColor: "#A9B5DF",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="count" name="Samples" radius={[6, 6, 0, 0]}>
                      {normalizedDistribution.map((entry, idx) => (
                        <Cell
                          key={`${entry.name}-${idx}`}
                          fill={CLUSTER_PALETTE[idx % CLUSTER_PALETTE.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-hidden rounded-xl border border-brand-mist/50">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                      <th className="px-4 py-2.5 font-semibold">Cluster</th>
                      <th className="px-4 py-2.5 font-semibold">Sample Count</th>
                      <th className="px-4 py-2.5 font-semibold">Proportion (%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-mist/30 bg-white">
                    {normalizedDistribution.map((item, idx) => (
                      <tr key={`${item.name}-${idx}`}>
                        <td className="flex items-center gap-2 px-4 py-2.5 font-semibold text-brand-navy">
                          <span
                            className="inline-block h-3 w-3 rounded-full"
                            style={{
                              backgroundColor:
                                CLUSTER_PALETTE[idx % CLUSTER_PALETTE.length],
                            }}
                          />
                          <span>{item.name}</span>
                        </td>
                        <td className="px-4 py-2.5 font-mono">
                          {item.count.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 font-mono font-semibold text-brand-indigo">
                          {item.percentage.toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* PANEL 3: CENTROID FEATURE PROFILES */}
      {activeTab === "centroids" && (
        <Card className="space-y-6">
          <div>
            <h2 className="text-base font-bold text-brand-navy">
              Cluster Centroid Feature Profiles
            </h2>
            <p className="text-xs text-brand-indigo">
              Compare normalized feature signatures across cluster centers to interpret segment characteristics.
            </p>
          </div>

          {centersError && centroidChartRows.length === 0 ? (
            <ErrorAlert error={centersError} title="Centroid Data Unavailable" />
          ) : centersLoading && centroidChartRows.length === 0 ? (
            <div className="py-16 text-center text-xs text-brand-indigo">
              Loading cluster centers...
            </div>
          ) : centroidChartRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-brand-mist py-16 text-center text-xs text-brand-indigo">
              No centroid coordinates found for this experiment.
            </div>
          ) : (
            <>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={centroidChartRows}
                    margin={{ top: 12, right: 24, left: 12, bottom: 52 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#A9B5DF"
                      strokeOpacity={0.35}
                    />
                    <XAxis
                      dataKey="feature"
                      angle={-25}
                      textAnchor="end"
                      interval={0}
                      height={64}
                      tick={{ fill: "#2D336B", fontSize: 11 }}
                    />
                    <YAxis tick={{ fill: "#2D336B", fontSize: 11 }} />
                    <Tooltip
                      formatter={(val: unknown) => formatNumber(Number(val), 4)}
                      contentStyle={{
                        borderRadius: "10px",
                        borderColor: "#A9B5DF",
                        fontSize: "12px",
                      }}
                    />
                    <Legend verticalAlign="top" height={34} />
                    {centroidClusterKeys.map((cKey, idx) => (
                      <Line
                        key={cKey}
                        type="monotone"
                        dataKey={cKey}
                        name={cKey.replace("_", " ")}
                        stroke={CLUSTER_PALETTE[idx % CLUSTER_PALETTE.length]}
                        strokeWidth={2.2}
                        dot={{ r: 3.5 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-x-auto rounded-xl border border-brand-mist/50">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                      <th className="px-4 py-2.5 font-semibold">Feature</th>
                      {centroidClusterKeys.map((cKey) => (
                        <th key={cKey} className="px-4 py-2.5 font-semibold">
                          {cKey.replace("_", " ")}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-mist/30 bg-white">
                    {centroidChartRows.map((row) => (
                      <tr key={String(row.feature)}>
                        <td className="px-4 py-2 font-mono font-semibold text-brand-navy">
                          {String(row.feature)}
                        </td>
                        {centroidClusterKeys.map((cKey) => (
                          <td
                            key={cKey}
                            className="px-4 py-2 font-mono text-brand-indigo"
                          >
                            {formatNumber(Number(row[cKey] ?? 0), 4)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
      )}

      {/* PANEL 4: MULTI-START CONVERGENCE TRAJECTORY */}
      {activeTab === "convergence" && (
        <Card className="space-y-5">
          <div>
            <h2 className="text-base font-bold text-brand-navy">
              Multi-Start VNS + IP-DCA Objective Trajectory
            </h2>
            <p className="text-xs text-brand-indigo">
              Compares Penalized Objective and MSSC across independent initializations to verify global minimum selection.
            </p>
          </div>

          {initLoading ? (
            <div className="py-16 text-center text-xs text-brand-indigo">
              Loading multi-start initialization history...
            </div>
          ) : convergenceSeries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-brand-mist py-16 text-center text-xs text-brand-indigo">
              No multi-start initialization records found for this experiment.
            </div>
          ) : (
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={convergenceSeries}
                  margin={{ top: 12, right: 24, left: 16, bottom: 12 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#A9B5DF"
                    strokeOpacity={0.35}
                  />
                  <XAxis dataKey="run" tick={{ fill: "#2D336B", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#2D336B", fontSize: 11 }} />
                  <Tooltip
                    formatter={(val: unknown) => formatNumber(Number(val), 4)}
                    contentStyle={{
                      borderRadius: "10px",
                      borderColor: "#A9B5DF",
                      fontSize: "12px",
                    }}
                  />
                  <Legend verticalAlign="top" height={34} />
                  <Line
                    type="monotone"
                    dataKey="objective"
                    name="Penalized Objective"
                    stroke="#2D336B"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: "#2D336B" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="mssc"
                    name="Hard / Soft MSSC"
                    stroke="#10B981"
                    strokeWidth={2}
                    dot={{ r: 3.5, fill: "#10B981" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      )}

      {/* PANEL 5: GROUND-TRUTH LABEL COMPARISON */}
      {activeTab === "labels" && (
        <Card className="space-y-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-base font-bold text-brand-navy">
                Cluster vs. Ground-Truth Label Comparison
              </h2>
              <p className="text-xs text-brand-indigo">
                Cross-tabulate predicted cluster assignments against a categorical ground-truth column (if present in dataset).
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSubmittedTargetCol(targetColumnInput.trim());
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={targetColumnInput}
                onChange={(e) => setTargetColumnInput(e.target.value)}
                placeholder="e.g. Species or Segment_Label"
                className="h-9 rounded-lg border border-brand-mist bg-white px-3 text-xs text-brand-navy focus:border-brand-indigo focus:outline-none"
              />
              <Button type="submit" size="sm" disabled={!targetColumnInput.trim()}>
                <Layers className="h-3.5 w-3.5" />
                <span>Compare Labels</span>
              </Button>
            </form>
          </div>

          {labelError ? (
            <ErrorAlert
              error={labelError}
              title="Label Comparison Failed"
            />
          ) : labelLoading ? (
            <div className="py-16 text-center text-xs text-brand-indigo">
              Computing label cross-tabulation...
            </div>
          ) : !submittedTargetCol ? (
            <div className="rounded-xl border border-dashed border-brand-mist py-12 text-center text-xs text-brand-indigo">
              Enter a target label column name above and click <strong>Compare Labels</strong> to inspect cluster purity.
            </div>
          ) : labelStackRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-brand-mist py-12 text-center text-xs text-brand-indigo">
              No label cross-tabulation records returned for column <strong>{submittedTargetCol}</strong>.
            </div>
          ) : (
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={labelStackRows}
                  margin={{ top: 12, right: 24, left: 12, bottom: 12 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#A9B5DF"
                    strokeOpacity={0.35}
                  />
                  <XAxis dataKey="cluster" tick={{ fill: "#2D336B", fontSize: 12 }} />
                  <YAxis tick={{ fill: "#2D336B", fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      borderColor: "#A9B5DF",
                      fontSize: "12px",
                    }}
                  />
                  <Legend verticalAlign="top" height={34} />
                  {trueLabelKeys.map((lbl, idx) => (
                    <Bar
                      key={lbl}
                      dataKey={lbl}
                      stackId="a"
                      fill={CLUSTER_PALETTE[idx % CLUSTER_PALETTE.length]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}