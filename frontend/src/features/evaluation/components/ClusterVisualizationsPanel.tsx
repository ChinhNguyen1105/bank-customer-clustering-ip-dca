"use client";

import React, { useMemo, useState } from "react";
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
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Compass,
  ScatterChart as ScatterIcon,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { formatNumber } from "@/lib/utils";
import {
  useCentroidProfileVisualization,
  useClusterAssignments,
  useClusterSizesVisualization,
  useProjectionVisualization,
} from "../hooks/useEvaluation";
import { useExperimentResults } from "@/features/experiments/hooks/useExperiments";

interface ClusterVisualizationsPanelProps {
  experimentId: string;
}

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

export function ClusterVisualizationsPanel({
  experimentId,
}: ClusterVisualizationsPanelProps) {
  const [vizTab, setVizTab] = useState<
    "projection" | "sizes" | "profile" | "assignments"
  >("profile");
  const [selectedClusterFilter, setSelectedClusterFilter] = useState<string>("");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const { data: expResults } = useExperimentResults(experimentId, true);

  const {
    data: projectionData,
    isLoading: projLoading,
    error: projError,
  } = useProjectionVisualization(experimentId, "PCA", vizTab === "projection");

  const {
    data: sizesData,
    isLoading: sizesLoading,
    error: sizesError,
  } = useClusterSizesVisualization(experimentId, vizTab === "sizes");

  const {
    data: profileData,
    isLoading: profileLoading,
    error: profileError,
  } = useCentroidProfileVisualization(experimentId, vizTab === "profile");

  const {
    data: assignmentsRes,
    isLoading: assignLoading,
    error: assignError,
  } = useClusterAssignments(
    experimentId,
    {
      cluster_label:
        selectedClusterFilter !== "" ? Number(selectedClusterFilter) : undefined,
      page,
      page_size: pageSize,
    },
    vizTab === "assignments"
  );

  // Normalize Projection Scatter Series by Cluster
  const scatterGroups = useMemo(() => {
    const pts = projectionData?.points ?? [];
    const byCluster = new Map<number, { x: number; y: number; id?: string | number }[]>();
    for (const p of pts) {
      if (p.is_centroid) continue;
      const c = Number(p.cluster ?? 0);
      if (!byCluster.has(c)) byCluster.set(c, []);
      byCluster.get(c)!.push({ x: p.x, y: p.y, id: p.id ?? p.sample_index });
    }
    return Array.from(byCluster.entries()).sort((a, b) => a[0] - b[0]);
  }, [projectionData]);

  // Normalize Cluster Sizes Bar Data
  const normalizedSizes = useMemo(() => {
    const rawList = (
      Array.isArray(sizesData?.clusters)
        ? sizesData.clusters
        : Array.isArray(sizesData)
        ? sizesData
        : []
    ) as Array<Record<string, unknown>>;

    if (rawList.length > 0) {
      const total = rawList.reduce(
        (s, c) => s + Number(c.count ?? c.sample_count ?? c.size ?? 0),
        0
      );
      return rawList.map((c, idx) => {
        const label =
          c.cluster_label ?? c.cluster ?? c.label ?? c.cluster_id ?? idx;
        const cnt = Number(c.count ?? c.sample_count ?? c.size ?? 0);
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
    const mapObj = sizesData?.cluster_sizes ?? expResults?.cluster_sizes ?? {};
    const entries = Object.entries(mapObj);
    const total = entries.reduce((s, [, v]) => s + Number(v ?? 0), 0);
    return entries.map(([k, v]) => ({
      name: `Cluster ${k}`,
      cluster: Number(k),
      count: Number(v ?? 0),
      percentage: total > 0 ? (Number(v ?? 0) / total) * 100 : 0,
    }));
  }, [sizesData, expResults?.cluster_sizes]);

  // Normalize Centroid Feature Profile Data (for multi-line comparison across features)
  const { profileChartData, profileClusterKeys } = useMemo(() => {
    if (Array.isArray(profileData?.profiles) && profileData.profiles.length > 0) {
      const featureKeys =
        profileData.feature_names ??
        Object.keys(profileData.profiles[0].features ?? {});
      const clusterKeys = profileData.profiles.map((p) => `Cluster_${p.cluster}`);
      const rows = featureKeys.map((feat) => {
        const row: Record<string, string | number> = { feature: feat };
        profileData.profiles!.forEach((p) => {
          row[`Cluster_${p.cluster}`] = Number(p.features?.[feat] ?? 0);
        });
        return row;
      });
      return { profileChartData: rows, profileClusterKeys: clusterKeys };
    }

    const rawMatrix =
      profileData?.centroids ?? expResults?.centers ?? expResults?.centroids ?? [];
    if (rawMatrix.length === 0) {
      return { profileChartData: [], profileClusterKeys: [] };
    }

    const numFeatures = rawMatrix[0].length;
    const fNames =
      profileData?.feature_names ??
      expResults?.feature_names ??
      Array.from({ length: numFeatures }, (_, i) => `F_${i + 1}`);
    const clusterKeys = rawMatrix.map((_, k) => `Cluster_${k}`);

    const rows = fNames.map((feat, fIdx) => {
      const row: Record<string, string | number> = { feature: feat };
      rawMatrix.forEach((cVec, kIdx) => {
        row[`Cluster_${kIdx}`] = Number(cVec[fIdx] ?? 0);
      });
      return row;
    });

    return { profileChartData: rows, profileClusterKeys: clusterKeys };
  }, [profileData, expResults]);

  const assignments = assignmentsRes?.data ?? [];
  const totalAssignments = assignmentsRes?.pagination?.total_items ?? 0;
  const totalAssignPages = Math.max(
    1,
    assignmentsRes?.pagination?.total_pages ?? 1
  );

  return (
    <div className="space-y-6">
      {/* Sub-navigation for Visual Analytics */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-brand-mist/60 bg-brand-canvas p-1.5">
        <button
          type="button"
          onClick={() => setVizTab("projection")}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            vizTab === "projection"
              ? "bg-brand-navy text-white shadow-sm"
              : "text-brand-navy/75 hover:text-brand-navy"
          }`}
        >
          <ScatterIcon className="h-3.5 w-3.5" />
          <span>2D PCA Projection (UC22)</span>
        </button>

        <button
          type="button"
          onClick={() => setVizTab("sizes")}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            vizTab === "sizes"
              ? "bg-brand-navy text-white shadow-sm"
              : "text-brand-navy/75 hover:text-brand-navy"
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          <span>Cluster Sizes (UC23)</span>
        </button>

        <button
          type="button"
          onClick={() => setVizTab("profile")}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            vizTab === "profile"
              ? "bg-brand-navy text-white shadow-sm"
              : "text-brand-navy/75 hover:text-brand-navy"
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span>Centroid Profile & Personas (UC24, UC48)</span>
        </button>

        <button
          type="button"
          onClick={() => setVizTab("assignments")}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
            vizTab === "assignments"
              ? "bg-brand-navy text-white shadow-sm"
              : "text-brand-navy/75 hover:text-brand-navy"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>Customer Assignments (UC25)</span>
        </button>
      </div>

      {/* TAB 1: 2D PCA SCATTER PROJECTION (UC22) */}
      {vizTab === "projection" && (
        <div className="rounded-xl border border-brand-mist/50 bg-white p-5">
          <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-bold text-brand-navy">
                2D Spatial Cluster Projection ({projectionData?.method ?? "PCA"})
              </h3>
              <p className="text-xs text-brand-indigo">
                Visualizes customer segment separation and intra-cluster density in reduced 2D space.
              </p>
            </div>
            {Array.isArray(projectionData?.explained_variance) &&
              projectionData.explained_variance.length >= 2 && (
                <span className="rounded-md bg-brand-canvas px-2.5 py-1 font-mono text-xs font-semibold text-brand-navy">
                  Explained Variance: PC1 {(projectionData.explained_variance[0] * 100).toFixed(1)}% • PC2{" "}
                  {(projectionData.explained_variance[1] * 100).toFixed(1)}%
                </span>
              )}
          </div>

          {projError ? (
            <ErrorAlert error={projError} title="Projection Visualization Unavailable" />
          ) : projLoading ? (
            <div className="py-16 text-center text-xs text-brand-indigo">
              Computing 2D projection coordinates...
            </div>
          ) : scatterGroups.length === 0 ? (
            <div className="rounded-xl border border-dashed border-brand-mist py-12 text-center text-xs text-brand-indigo">
              No 2D projection points available for this experiment.
            </div>
          ) : (
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 16, right: 24, bottom: 20, left: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#A9B5DF" strokeOpacity={0.35} />
                  <XAxis
                    type="number"
                    dataKey="x"
                    name="Component 1"
                    tick={{ fill: "#2D336B", fontSize: 11 }}
                    label={{
                      value: "Principal Component 1",
                      position: "insideBottom",
                      offset: -10,
                      fill: "#2D336B",
                      fontSize: 11,
                    }}
                  />
                  <YAxis
                    type="number"
                    dataKey="y"
                    name="Component 2"
                    tick={{ fill: "#2D336B", fontSize: 11 }}
                    label={{
                      value: "Component 2",
                      angle: -90,
                      position: "insideLeft",
                      fill: "#2D336B",
                      fontSize: 11,
                    }}
                  />
                  <ZAxis range={[36, 36]} />
                  <Tooltip
                    cursor={{ strokeDasharray: "3 3" }}
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#A9B5DF",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                    formatter={(val: unknown) => formatNumber(Number(val), 4)}
                  />
                  <Legend verticalAlign="top" height={32} />
                  {scatterGroups.map(([clusterIdx, pts]) => (
                    <Scatter
                      key={clusterIdx}
                      name={`Cluster ${clusterIdx}`}
                      data={pts}
                      fill={CLUSTER_PALETTE[clusterIdx % CLUSTER_PALETTE.length]}
                    />
                  ))}
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CLUSTER SIZES & PROPORTION (UC23) */}
      {vizTab === "sizes" && (
        <div className="rounded-xl border border-brand-mist/50 bg-white p-5">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-brand-navy">
              Customer Segment Size & Share Distribution (UC23)
            </h3>
            <p className="text-xs text-brand-indigo">
              Evaluates segment balance and detects degenerate/empty clusters.
            </p>
          </div>

          {sizesError && normalizedSizes.length === 0 ? (
            <ErrorAlert error={sizesError} title="Cluster Size Data Unavailable" />
          ) : sizesLoading && normalizedSizes.length === 0 ? (
            <div className="py-16 text-center text-xs text-brand-indigo">
              Loading cluster distribution...
            </div>
          ) : normalizedSizes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-brand-mist py-12 text-center text-xs text-brand-indigo">
              No cluster size statistics available.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={normalizedSizes}
                    margin={{ top: 12, right: 20, left: 10, bottom: 12 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#A9B5DF" strokeOpacity={0.35} />
                    <XAxis dataKey="name" tick={{ fill: "#2D336B", fontSize: 12 }} />
                    <YAxis tick={{ fill: "#2D336B", fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        borderColor: "#A9B5DF",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="count" name="Customers" radius={[6, 6, 0, 0]}>
                      {normalizedSizes.map((entry, idx) => (
                        <Cell
                          key={`${entry.name}-${idx}`}
                          fill={CLUSTER_PALETTE[idx % CLUSTER_PALETTE.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-hidden rounded-xl border border-brand-mist/45">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-brand-mist/45 bg-brand-canvas/70 text-brand-navy">
                      <th className="px-4 py-2.5 font-semibold">Segment</th>
                      <th className="px-4 py-2.5 font-semibold">Customer Count</th>
                      <th className="px-4 py-2.5 font-semibold">Share (%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-mist/30">
                    {normalizedSizes.map((item, idx) => (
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
        </div>
      )}

      {/* TAB 3: CENTROID PROFILE & PERSONAS (UC24, UC48) */}
      {vizTab === "profile" && (
        <div className="rounded-xl border border-brand-mist/50 bg-white p-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-brand-navy">
              Cluster Centroid Feature Profile & Behavioral Interpretation (UC24, UC48)
            </h3>
            <p className="text-xs text-brand-indigo">
              Compare normalized feature magnitudes across centroids to characterize each customer segment.
            </p>
          </div>

          {profileError && profileChartData.length === 0 ? (
            <ErrorAlert error={profileError} title="Centroid Profile Unavailable" />
          ) : profileLoading && profileChartData.length === 0 ? (
            <div className="py-16 text-center text-xs text-brand-indigo">
              Loading centroid profiles...
            </div>
          ) : profileChartData.length === 0 ? (
            <div className="rounded-xl border border-dashed border-brand-mist py-12 text-center text-xs text-brand-indigo">
              No centroid feature profile data available.
            </div>
          ) : (
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={profileChartData}
                  margin={{ top: 12, right: 24, left: 12, bottom: 48 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#A9B5DF" strokeOpacity={0.35} />
                  <XAxis
                    dataKey="feature"
                    angle={-25}
                    textAnchor="end"
                    interval={0}
                    height={60}
                    tick={{ fill: "#2D336B", fontSize: 11 }}
                  />
                  <YAxis tick={{ fill: "#2D336B", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#A9B5DF",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                    formatter={(val: unknown) => formatNumber(Number(val), 4)}
                  />
                  <Legend verticalAlign="top" height={32} />
                  {profileClusterKeys.map((cKey, idx) => (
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
          )}
        </div>
      )}

      {/* TAB 4: CUSTOMER SEGMENT ASSIGNMENTS (UC25) */}
      {vizTab === "assignments" && (
        <div className="space-y-4 rounded-xl border border-brand-mist/50 bg-white p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-bold text-brand-navy">
                Customer Segment Assignments (UC25)
              </h3>
              <p className="text-xs text-brand-indigo">
                Inspect individual customer records and their assigned cluster labels.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-brand-indigo">Filter Cluster:</span>
              <select
                value={selectedClusterFilter}
                onChange={(e) => {
                  setSelectedClusterFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
              >
                <option value="">All Clusters</option>
                {Array.from(
                  { length: expResults?.actual_cluster_count ?? 8 },
                  (_, i) => (
                    <option key={i} value={String(i)}>
                      Cluster {i}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          {assignError ? (
            <ErrorAlert error={assignError} title="Failed to Load Assignments" />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-brand-mist/50">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                    <th className="px-4 py-2.5 font-semibold">Record #</th>
                    <th className="px-4 py-2.5 font-semibold">Row Index</th>
                    <th className="px-4 py-2.5 font-semibold">Assigned Cluster</th>
                    <th className="px-4 py-2.5 font-semibold">Membership</th>
                    <th className="px-4 py-2.5 font-semibold">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-mist/30 bg-white">
                  {assignLoading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-brand-indigo">
                        Loading customer segment assignments...
                      </td>
                    </tr>
                  ) : assignments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-brand-indigo">
                        No customer assignment records found for the selected cluster filter.
                      </td>
                    </tr>
                  ) : (
                    assignments.map((row, idx) => {
                      const cIdx = Number(row.cluster_label ?? row.cluster ?? 0);
                      const recNum =
                        row.record_number ?? (page - 1) * pageSize + idx + 1;
                      const rowIdx =
                        row.row_index ?? (page - 1) * pageSize + idx;
                      const rawMembership =
                        row.membership ?? row.membership_probability ?? null;
                      const formattedMembership = Array.isArray(rawMembership)
                        ? `[${rawMembership
                            .map((v) => Number(v).toFixed(3))
                            .join(", ")}]`
                        : rawMembership !== undefined && rawMembership !== null
                        ? formatNumber(Number(rawMembership), 4)
                        : "—";

                      return (
                        <tr key={recNum} className="hover:bg-brand-canvas/40">
                          <td className="px-4 py-2 font-mono font-semibold text-brand-navy">
                            #{recNum}
                          </td>
                          <td className="px-4 py-2 font-mono text-brand-indigo">
                            {row.customer_id ?? `row_${rowIdx}`}
                          </td>
                          <td className="px-4 py-2">
                            <span
                              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white"
                              style={{
                                backgroundColor:
                                  CLUSTER_PALETTE[cIdx % CLUSTER_PALETTE.length],
                              }}
                            >
                              Cluster {cIdx}
                            </span>
                          </td>
                          <td className="px-4 py-2 font-mono text-brand-navy">
                            {formattedMembership}
                          </td>
                          <td className="px-4 py-2 font-mono text-brand-navy">
                            {row.confidence !== undefined && row.confidence !== null
                              ? formatNumber(row.confidence, 4)
                              : "—"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          <div className="flex items-center justify-between text-xs text-brand-indigo">
            <span>
              Total records: <strong className="text-brand-navy">{totalAssignments.toLocaleString()}</strong>
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </Button>
              <span className="px-2 font-medium text-brand-navy">
                Page {page} / {totalAssignPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalAssignPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
