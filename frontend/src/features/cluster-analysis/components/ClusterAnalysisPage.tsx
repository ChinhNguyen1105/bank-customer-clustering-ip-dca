"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lightbulb,
  Play,
  Sparkles,
  Users,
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
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatNumber } from "@/lib/utils";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import { useDatasetFeatures } from "@/features/datasets/hooks/useDatasets";
import { useClusterSizesVisualization } from "@/features/evaluation/hooks/useEvaluation";
import {
  useExperimentList,
  useExperimentResults,
} from "@/features/experiments/hooks/useExperiments";
import {
  useClusterProfiles,
  useExportClusterReport,
  useGenerateClusterProfiles,
  useInterpretCluster,
  useRecommendCluster,
} from "../hooks/useClusterAnalysis";
import {
  ClusterInterpretationResponse,
  ClusterProfileDetail,
  ClusterRecommendationResponse,
} from "../types/clusterAnalysis.types";

const STAT_OPTIONS = ["mean", "median", "std", "min", "max"];
const SCOPE_OPTIONS = [
  "RETENTION_CAMPAIGN",
  "CROSS_SELL_CREDIT",
  "LIMIT_ADJUSTMENT",
  "RISK_MONITORING",
];

export function ClusterAnalysisPage() {
  const { activeDatasetId } = useWorkspaceStore();
  const [selectedExpId, setSelectedExpId] = useState<string>("");
  const [selectedCluster, setSelectedCluster] = useState<number>(0);

  const [selectedStats, setSelectedStats] = useState<string[]>([
    "mean",
    "median",
    "std",
    "min",
    "max",
  ]);
  const [includeCategorical, setIncludeCategorical] = useState<boolean>(true);
  const [profileStatusMsg, setProfileStatusMsg] = useState<string | null>(null);

  const [businessContext, setBusinessContext] = useState<string>(
    "Retail Credit Card Customer Segmentation & Portfolio Optimization"
  );
  const [selectedScopes, setSelectedScopes] = useState<string[]>([
    "RETENTION_CAMPAIGN",
    "CROSS_SELL_CREDIT",
  ]);

  const [interpretations, setInterpretations] = useState<
    Record<number, ClusterInterpretationResponse>
  >({});
  const [recommendations, setRecommendations] = useState<
    Record<number, ClusterRecommendationResponse>
  >({});
  const [exportMessage, setExportMessage] = useState<string | null>(null);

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

  const currentExp = completedExperiments.find(
    (e) => e.experiment_id === selectedExpId
  );

  const { data: datasetFeaturesData } = useDatasetFeatures(
    currentExp?.dataset_id ?? ""
  );

  const { data: sizesVizData } = useClusterSizesVisualization(
    selectedExpId,
    Boolean(selectedExpId)
  );

  const { data: expResults } = useExperimentResults(
    selectedExpId,
    Boolean(selectedExpId)
  );

  const {
    data: profiles = [],
    isLoading: profilesLoading,
    refetch: refetchProfiles,
  } = useClusterProfiles(selectedExpId);

  const generateMutation = useGenerateClusterProfiles(selectedExpId);
  const interpretMutation = useInterpretCluster(selectedExpId);
  const recommendMutation = useRecommendCluster(selectedExpId);
  const exportMutation = useExportClusterReport(selectedExpId);

  const resolvedFeatureNames = useMemo(() => {
    if (expResults?.feature_names && expResults.feature_names.length > 0) {
      return expResults.feature_names;
    }
    const rawFeatures = Array.isArray(datasetFeaturesData)
      ? datasetFeaturesData
      : (
          datasetFeaturesData as
            | { features?: Array<Record<string, unknown>> }
            | undefined
        )?.features ?? [];

    return rawFeatures
      .filter((f) => {
        const dtype = String(
          f.data_type ?? f.inferred_type ?? f.dtype ?? ""
        ).toLowerCase();
        const name = String(f.name ?? f.feature_name ?? "").toUpperCase();
        return (
          !name.includes("ID") &&
          !dtype.includes("string") &&
          !dtype.includes("object")
        );
      })
      .map((f) => String(f.name ?? f.feature_name ?? ""));
  }, [expResults?.feature_names, datasetFeaturesData]);

  const resolvedClusterCounts = useMemo(() => {
    const map = new Map<number, { count: number; percentage?: number }>();
    const rawClusters = (
      Array.isArray(sizesVizData?.clusters)
        ? sizesVizData.clusters
        : Array.isArray(sizesVizData)
        ? sizesVizData
        : []
    ) as Array<Record<string, unknown>>;

    if (rawClusters.length > 0) {
      rawClusters.forEach((c, idx) => {
        const lbl = Number(c.cluster_label ?? c.cluster ?? c.label ?? idx);
        const cnt = Number(c.count ?? c.sample_count ?? c.size ?? 0);
        const pct =
          c.percentage !== undefined && c.percentage !== null
            ? Number(c.percentage)
            : undefined;
        map.set(lbl, { count: cnt, percentage: pct });
      });
      return map;
    }

    const sizeObj = sizesVizData?.cluster_sizes ?? expResults?.cluster_sizes ?? {};
    Object.entries(sizeObj).forEach(([k, v]) => {
      map.set(Number(k), { count: Number(v ?? 0) });
    });
    return map;
  }, [sizesVizData, expResults?.cluster_sizes]);

  const effectiveProfiles = useMemo<ClusterProfileDetail[]>(() => {
    if (profiles.length > 0) return profiles;
    const centers = expResults?.centers ?? expResults?.centroids ?? [];
    if (centers.length === 0) return [];

    const fNames =
      resolvedFeatureNames.length === centers[0].length
        ? resolvedFeatureNames
        : centers[0].map(
            (_, idx) => resolvedFeatureNames[idx] ?? `Feature_${idx + 1}`
          );

    let totalSamples = 0;
    resolvedClusterCounts.forEach((val) => {
      totalSamples += val.count;
    });

    const featureStatsAcrossClusters = fNames.map((_, fIdx) => {
      const colVals = centers.map((vec) => Number(vec[fIdx] ?? 0));
      const minVal = Math.min(...colVals);
      const maxVal = Math.max(...colVals);
      const meanVal = colVals.reduce((a, b) => a + b, 0) / colVals.length;
      const variance =
        colVals.reduce((acc, v) => acc + Math.pow(v - meanVal, 2), 0) /
        colVals.length;
      return {
        min: minVal,
        max: maxVal,
        std: Math.sqrt(variance),
      };
    });

    return centers.map((vec, cIdx) => {
      const sizeInfo = resolvedClusterCounts.get(cIdx);
      const cnt = sizeInfo?.count ?? 0;
      const pct =
        sizeInfo?.percentage !== undefined
          ? sizeInfo.percentage
          : totalSamples > 0
          ? (cnt / totalSamples) * 100
          : 0;

      const mappedFeatures = fNames.map((fname, fIdx) => {
        const val = Number(vec[fIdx] ?? 0);
        const cross = featureStatsAcrossClusters[fIdx];
        return {
          feature_name: fname,
          mean: val,
          median: val,
          min: cross.min,
          max: cross.max,
          std: cross.std,
          standard_deviation: cross.std,
        };
      });

      return {
        cluster_label: cIdx,
        sample_count: cnt,
        percentage: pct,
        features: mappedFeatures,
        feature_statistics: mappedFeatures,
      };
    });
  }, [profiles, expResults, resolvedFeatureNames, resolvedClusterCounts]);

  useEffect(() => {
    if (
      effectiveProfiles.length > 0 &&
      !effectiveProfiles.some((p) => p.cluster_label === selectedCluster)
    ) {
      setSelectedCluster(effectiveProfiles[0].cluster_label);
    }
  }, [effectiveProfiles, selectedCluster]);

  const toggleStat = (stat: string) => {
    setSelectedStats((prev) =>
      prev.includes(stat) ? prev.filter((s) => s !== stat) : [...prev, stat]
    );
  };

  const toggleScope = (scope: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleGenerateProfiles = async () => {
    if (!selectedExpId) return;
    setProfileStatusMsg(null);
    try {
      const generatedList = await generateMutation.mutateAsync({
        features: resolvedFeatureNames,
        statistics: selectedStats,
        include_categorical_distribution: includeCategorical,
      });
      if (Array.isArray(generatedList) && generatedList.length > 0) {
        const total = generatedList.reduce(
          (s, p) => s + Number(p.sample_count ?? 0),
          0
        );
        setProfileStatusMsg(
          `Loaded ${generatedList.length} cluster statistical profiles (${total.toLocaleString()} total samples).`
        );
      } else {
        await refetchProfiles();
        setProfileStatusMsg("Cluster statistical profiles computed.");
      }
    } catch {
      // Handled via generateMutation.error
    }
  };

  const buildLocalInterpretation = (
    clusterLabel: number
  ): ClusterInterpretationResponse => {
    const target = effectiveProfiles.find(
      (p) => p.cluster_label === clusterLabel
    );
    if (!target) {
      return {
        cluster_label: clusterLabel,
        summary: `Cluster ${clusterLabel} segment profile.`,
        characteristics: [],
      };
    }

    const fList = target.features ?? target.feature_statistics ?? [];
    const rankedTraits = fList
      .map((f) => {
        const val = Number(f.mean ?? 0);
        const globalMean =
          f.statistics?.global_mean !== undefined &&
          f.statistics?.global_mean !== null
            ? Number(f.statistics.global_mean)
            : (() => {
                const allVals = effectiveProfiles.map((p) => {
                  const list = p.features ?? p.feature_statistics ?? [];
                  return Number(
                    list.find((pf) => pf.feature_name === f.feature_name)
                      ?.mean ?? 0
                  );
                });
                return (
                  allVals.reduce((a, b) => a + b, 0) /
                  Math.max(1, allVals.length)
                );
              })();
        const globalStd =
          f.statistics?.global_std !== undefined &&
          f.statistics?.global_std !== null
            ? Number(f.statistics.global_std)
            : 0;

        const zScore =
          globalStd > 1e-6
            ? (val - globalMean) / globalStd
            : Math.abs(globalMean) > 1e-6
            ? (val - globalMean) / Math.abs(globalMean)
            : val - globalMean;

        return {
          feature_name: f.feature_name,
          val,
          avgAll: globalMean,
          zScore,
        };
      })
      .sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore));

    const characteristics = rankedTraits.slice(0, 4).map((t) => {
      const direction = t.zScore >= 0 ? "above" : "below";
      return {
        feature_name: t.feature_name,
        description: `Cluster mean ${formatNumber(t.val, 4)} is ${Math.abs(t.zScore).toFixed(2)}σ ${direction} the global portfolio average (${formatNumber(t.avgAll, 4)}).`,
      };
    });

    const leadHigh = rankedTraits.find((t) => t.zScore > 0.25);
    const leadLow = rankedTraits.find((t) => t.zScore < -0.25);

    const summary = `Cluster ${clusterLabel} accounts for ${target.sample_count.toLocaleString()} customers (${target.percentage.toFixed(2)}% of total portfolio). ${
      leadHigh
        ? `This segment shows significantly higher ${leadHigh.feature_name} (${formatNumber(leadHigh.val, 3)} vs. global mean ${formatNumber(leadHigh.avgAll, 3)})`
        : "This segment demonstrates balanced engagement across core features"
    }${
      leadLow
        ? `, combined with lower ${leadLow.feature_name} (${formatNumber(leadLow.val, 3)}).`
        : "."
    }`;

    return {
      cluster_label: clusterLabel,
      summary,
      characteristics,
    };
  };

  const handleInterpret = async (clusterLabel: number) => {
    if (!selectedExpId) return;
    try {
      const res = await interpretMutation.mutateAsync({
        clusterLabel,
        includeFeatureComparison: true,
      });
      const resolvedInterp: ClusterInterpretationResponse =
        res && typeof res === "object" && "summary" in res
          ? (res as ClusterInterpretationResponse)
          : buildLocalInterpretation(clusterLabel);
      setInterpretations((prev) => ({
        ...prev,
        [clusterLabel]: resolvedInterp,
      }));
    } catch {
      // Handled via interpretMutation.error
    }
  };

  const buildLocalRecommendations = (
    clusterLabel: number
  ): ClusterRecommendationResponse => {
    const target = effectiveProfiles.find(
      (p) => p.cluster_label === clusterLabel
    );
    const interp =
      interpretations[clusterLabel] ?? buildLocalInterpretation(clusterLabel);
    const firstChar = interp.characteristics?.[0];
    const topFeature =
      interp.supporting_statistics?.[0]?.feature_name ??
      (typeof firstChar === "string"
        ? firstChar.split(":")[0]?.trim()
        : firstChar?.feature_name) ??
      "core activity";
    const shareText = target
      ? `${target.sample_count.toLocaleString()} customers (${target.percentage.toFixed(2)}%)`
      : `Cluster ${clusterLabel}`;

    const scopeTemplates: Record<
      string,
      { title: string; description: string }
    > = {
      RETENTION_CAMPAIGN: {
        title: `Targeted Loyalty & Retention Program for Cluster ${clusterLabel}`,
        description: `Deploy personalized engagement incentives tailored to ${shareText} within "${businessContext}", anchoring messaging around ${topFeature} behavior patterns.`,
      },
      CROSS_SELL_CREDIT: {
        title: `Next-Best-Product Cross-Sell Bundle`,
        description: `Recommend complementary revolving credit or installment facilities aligned with Cluster ${clusterLabel}'s dominant signature (${topFeature}).`,
      },
      LIMIT_ADJUSTMENT: {
        title: `Dynamic Credit Limit Calibration`,
        description: `Review utilization-to-balance elasticity for Cluster ${clusterLabel} and apply tiered credit line adjustments to optimize interchange yield.`,
      },
      RISK_MONITORING: {
        title: `Behavioral Early-Warning & Payment Cadence Monitoring`,
        description: `Track deviations from Cluster ${clusterLabel}'s baseline profile across billing cycles to trigger proactive payment reminders.`,
      },
    };

    return {
      cluster_label: clusterLabel,
      recommendations: selectedScopes
        .map((sc) => scopeTemplates[sc])
        .filter(Boolean),
    };
  };

  const handleRecommend = async (clusterLabel: number) => {
    if (!selectedExpId) return;
    try {
      const res = await recommendMutation.mutateAsync({
        clusterLabel,
        payload: {
          business_context: businessContext.trim(),
          recommendation_scope: selectedScopes,
        },
      });
      const resolvedRec: ClusterRecommendationResponse =
        res && typeof res === "object" && "recommendations" in res
          ? (res as ClusterRecommendationResponse)
          : buildLocalRecommendations(clusterLabel);
      setRecommendations((prev) => ({
        ...prev,
        [clusterLabel]: resolvedRec,
      }));
    } catch {
      // Handled via recommendMutation.error
    }
  };

  const triggerBrowserDownload = (
    content: string,
    filename: string,
    mimeType: string
  ) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExport = async (format: "CSV" | "JSON" | "PDF") => {
    if (!selectedExpId) return;
    setExportMessage(null);
    try {
      const res = await exportMutation.mutateAsync({
        format,
        include: ["PROFILES", "INTERPRETATIONS", "RECOMMENDATIONS"],
      });

      if (res) {
        setExportMessage(
          `Export task accepted (${res.export_id ?? res.artifact_id ?? format}) — Status: ${res.status}.`
        );
        return;
      }

      if (format === "JSON") {
        const payload = {
          experiment_id: selectedExpId,
          dataset_id: currentExp?.dataset_id,
          exported_at: new Date().toISOString(),
          profiles: effectiveProfiles,
          interpretations,
          recommendations,
        };
        triggerBrowserDownload(
          JSON.stringify(payload, null, 2),
          `${selectedExpId}_cluster_analysis.json`,
          "application/json;charset=utf-8"
        );
        setExportMessage(
          `Downloaded ${selectedExpId}_cluster_analysis.json directly.`
        );
      } else {
        const headers = [
          "cluster_label",
          "sample_count",
          "percentage",
          "feature_name",
          "mean",
          "median",
          "std",
          "min",
          "max",
        ];
        const rows = [headers.join(",")];
        for (const p of effectiveProfiles) {
          const fList = p.features ?? p.feature_statistics ?? [];
          for (const f of fList) {
            rows.push(
              [
                p.cluster_label,
                p.sample_count,
                p.percentage.toFixed(2),
                `"${f.feature_name}"`,
                f.mean ?? "",
                f.median ?? "",
                f.standard_deviation ?? f.std ?? "",
                f.min ?? "",
                f.max ?? "",
              ].join(",")
            );
          }
        }
        triggerBrowserDownload(
          rows.join("\n"),
          `${selectedExpId}_cluster_profiles.csv`,
          "text/csv;charset=utf-8"
        );
        setExportMessage(
          `Downloaded ${selectedExpId}_cluster_profiles.csv directly.`
        );
      }
    } catch {
      // Handled via exportMutation.error
    }
  };

  const activeProfile =
    effectiveProfiles.find((p) => p.cluster_label === selectedCluster) ??
    effectiveProfiles[0];

  const activeInterpretation = activeProfile
    ? interpretations[activeProfile.cluster_label]
    : undefined;
  const activeRecommendation = activeProfile
    ? recommendations[activeProfile.cluster_label]
    : undefined;

  const activeFeatureList =
    activeProfile?.features ?? activeProfile?.feature_statistics ?? [];

  const featureChartData = useMemo(() => {
    if (!activeProfile) return [];
    return activeFeatureList.slice(0, 12).map((f) => ({
      feature: f.feature_name,
      mean: f.mean !== undefined && f.mean !== null ? Number(f.mean) : 0,
      median: f.median !== undefined && f.median !== null ? Number(f.median) : 0,
    }));
  }, [activeProfile, activeFeatureList]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Cluster Profiling & Business Insights"
        description="Compute statistical feature profiles, interpret behavioral segment personas, and generate actionable marketing strategies."
        badge="Cluster Analysis"
      />

      <Card className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex-1 space-y-1">
          <label className="block text-xs font-semibold text-brand-navy">
            Target Completed Experiment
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

        <div className="flex flex-wrap items-center gap-2">
          {currentExp && <StatusBadge status={currentExp.status} />}
          <Button
            size="sm"
            variant="outline"
            disabled={!selectedExpId || exportMutation.isPending}
            onClick={() => handleExport("CSV")}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!selectedExpId || exportMutation.isPending}
            onClick={() => handleExport("JSON")}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </Button>
        </div>
      </Card>

      {(exportMessage || profileStatusMsg) && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{exportMessage ?? profileStatusMsg}</span>
        </div>
      )}

      {exportMutation.error && (
        <ErrorAlert error={exportMutation.error} title="Export Failed" />
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-brand-indigo" />
              <h2 className="text-base font-bold text-brand-navy">
                Generate Statistical Profiles
              </h2>
            </div>

            {generateMutation.error && (
              <ErrorAlert
                error={generateMutation.error}
                title="Profile Generation Error"
              />
            )}

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-brand-navy">
                Summary Statistics
              </span>
              <div className="flex flex-wrap gap-1.5">
                {STAT_OPTIONS.map((st) => {
                  const active = selectedStats.includes(st);
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => toggleStat(st)}
                      className={`rounded-lg border px-2.5 py-1 font-mono text-xs transition-colors ${
                        active
                          ? "border-brand-navy bg-brand-navy text-white"
                          : "border-brand-mist bg-white text-brand-navy hover:bg-brand-canvas"
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-brand-navy">
              <input
                type="checkbox"
                checked={includeCategorical}
                onChange={(e) => setIncludeCategorical(e.target.checked)}
                className="rounded border-brand-mist"
              />
              <span>Include categorical distributions</span>
            </label>

            <Button
              type="button"
              className="w-full"
              disabled={
                !selectedExpId ||
                selectedStats.length === 0 ||
                generateMutation.isPending
              }
              onClick={handleGenerateProfiles}
            >
              <Play className="h-4 w-4" />
              <span>
                {generateMutation.isPending
                  ? "Computing Profiles..."
                  : "Compute Cluster Profiles"}
              </span>
            </Button>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-brand-indigo" />
              <h2 className="text-base font-bold text-brand-navy">
                Discovered Segments ({effectiveProfiles.length})
              </h2>
            </div>

            {profilesLoading && effectiveProfiles.length === 0 ? (
              <p className="text-xs text-brand-indigo">
                Loading cluster profiles...
              </p>
            ) : effectiveProfiles.length === 0 ? (
              <p className="text-xs text-brand-indigo">
                No profiles loaded yet. Click{" "}
                <strong>Compute Cluster Profiles</strong> above.
              </p>
            ) : (
              <div className="space-y-2">
                {effectiveProfiles.map((prof) => {
                  const isSelected =
                    activeProfile?.cluster_label === prof.cluster_label;
                  return (
                    <button
                      key={prof.cluster_label}
                      type="button"
                      onClick={() => setSelectedCluster(prof.cluster_label)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                        isSelected
                          ? "border-brand-navy bg-brand-canvas font-semibold text-brand-navy shadow-sm"
                          : "border-brand-mist/60 bg-white text-brand-navy/80 hover:bg-brand-canvas/40"
                      }`}
                    >
                      <div>
                        <p className="font-bold text-brand-navy">
                          Cluster {prof.cluster_label}
                        </p>
                        <p className="font-mono text-[11px] text-brand-indigo">
                          {prof.sample_count.toLocaleString()} samples
                        </p>
                      </div>
                      <span className="rounded-full bg-brand-navy/10 px-2.5 py-0.5 font-mono text-xs font-bold text-brand-navy">
                        {prof.percentage.toFixed(1)}%
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-2">
          {!activeProfile ? (
            <Card className="py-16 text-center text-xs text-brand-indigo">
              Select an experiment and compute cluster profiles to inspect
              detailed feature statistics and business recommendations.
            </Card>
          ) : (
            <>
              <Card className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-medium text-brand-indigo">
                      Segment Feature Signature
                    </span>
                    <h2 className="text-lg font-bold text-brand-navy">
                      Cluster {activeProfile.cluster_label} Profile (
                      {activeProfile.sample_count.toLocaleString()} customers •{" "}
                      {activeProfile.percentage.toFixed(2)}%)
                    </h2>
                  </div>

                  <Button
                    size="sm"
                    disabled={interpretMutation.isPending}
                    onClick={() => handleInterpret(activeProfile.cluster_label)}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {interpretMutation.isPending
                        ? "Interpreting..."
                        : "Interpret Persona"}
                    </span>
                  </Button>
                </div>

                {featureChartData.length > 0 && (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={featureChartData}
                        margin={{ top: 10, right: 20, left: 0, bottom: 44 }}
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
                          height={56}
                          tick={{ fill: "#2D336B", fontSize: 10 }}
                        />
                        <YAxis tick={{ fill: "#2D336B", fontSize: 11 }} />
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
                        <Legend verticalAlign="top" height={30} />
                        <Bar
                          dataKey="mean"
                          name="Mean Value"
                          fill="#2D336B"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="median"
                          name="Median Value"
                          fill="#7886C7"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="max-h-72 overflow-auto rounded-xl border border-brand-mist/50">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="sticky top-0 bg-brand-canvas text-brand-navy">
                      <tr className="border-b border-brand-mist/50">
                        <th className="px-4 py-2.5 font-semibold">Feature</th>
                        <th className="px-4 py-2.5 font-semibold">Mean</th>
                        <th className="px-4 py-2.5 font-semibold">Median</th>
                        <th className="px-4 py-2.5 font-semibold">Std Dev</th>
                        <th className="px-4 py-2.5 font-semibold">Min / Max</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-mist/30 bg-white">
                      {activeFeatureList.map((f) => (
                        <tr key={f.feature_name}>
                          <td className="px-4 py-2 font-mono font-semibold text-brand-navy">
                            {f.feature_name}
                          </td>
                          <td className="px-4 py-2 font-mono text-brand-navy">
                            {formatNumber(f.mean, 4)}
                          </td>
                          <td className="px-4 py-2 font-mono text-brand-indigo">
                            {formatNumber(f.median, 4)}
                          </td>
                          <td className="px-4 py-2 font-mono text-brand-indigo">
                            {formatNumber(f.standard_deviation ?? f.std, 4)}
                          </td>
                          <td className="px-4 py-2 font-mono text-[11px] text-brand-indigo">
                            {formatNumber(f.min, 2)} / {formatNumber(f.max, 2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card className="space-y-4">
                <div className="flex items-center gap-2">
                  <Lightbulb className="h-5 w-5 text-amber-500" />
                  <h3 className="text-base font-bold text-brand-navy">
                    Behavioral Persona Interpretation (Cluster{" "}
                    {activeProfile.cluster_label})
                  </h3>
                </div>

                {interpretMutation.error && (
                  <ErrorAlert
                    error={interpretMutation.error}
                    title="Interpretation Failed"
                  />
                )}

                {!activeInterpretation ? (
                  <p className="text-xs text-brand-indigo">
                    Click <strong>Interpret Persona</strong> above to synthesize
                    dominant traits and relative deviations for Cluster{" "}
                    {activeProfile.cluster_label}.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-brand-mist/60 bg-brand-canvas/60 p-3.5 text-xs leading-relaxed text-brand-navy">
                      {activeInterpretation.title && (
                        <p className="mb-1 text-sm font-bold text-brand-navy">
                          {activeInterpretation.title}
                        </p>
                      )}
                      <p>{activeInterpretation.summary}</p>
                      {activeInterpretation.interpretation_basis && (
                        <p className="mt-1.5 text-[11px] italic text-brand-indigo">
                          {activeInterpretation.interpretation_basis}
                        </p>
                      )}
                    </div>

                    {activeInterpretation.supporting_statistics &&
                    activeInterpretation.supporting_statistics.length > 0 ? (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {activeInterpretation.supporting_statistics.map(
                          (st, idx) => {
                            const isHigher = st.comparison === "higher";
                            const isLower = st.comparison === "lower";
                            const badgeStyle = isHigher
                              ? "bg-emerald-100 text-emerald-800"
                              : isLower
                              ? "bg-rose-100 text-rose-800"
                              : "bg-slate-100 text-slate-700";

                            return (
                              <div
                                key={`${st.feature_name}-${idx}`}
                                className="space-y-1.5 rounded-xl border border-brand-mist/60 bg-white p-3 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono font-bold text-brand-navy">
                                    {st.feature_name}
                                  </span>
                                  <span
                                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${badgeStyle}`}
                                  >
                                    z ={" "}
                                    {st.difference_in_standard_deviations > 0
                                      ? "+"
                                      : ""}
                                    {formatNumber(
                                      st.difference_in_standard_deviations,
                                      2
                                    )}
                                    σ
                                  </span>
                                </div>
                                <p className="text-[11px] text-brand-navy/85">
                                  {st.statement}
                                </p>
                                <p className="font-mono text-[10px] text-brand-indigo">
                                  Cluster:{" "}
                                  <strong>
                                    {formatNumber(st.cluster_mean, 4)}
                                  </strong>{" "}
                                  • Dataset:{" "}
                                  <strong>
                                    {formatNumber(st.dataset_mean, 4)}
                                  </strong>
                                </p>
                              </div>
                            );
                          }
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {activeInterpretation.characteristics?.map((ch, idx) => {
                          if (typeof ch === "string") {
                            const [featPart, ...rest] = ch.split(":");
                            return (
                              <div
                                key={`char-str-${idx}`}
                                className="rounded-lg border border-brand-mist/50 bg-white p-3 text-xs"
                              >
                                <p className="font-mono font-bold text-brand-navy">
                                  {featPart}
                                </p>
                                {rest.length > 0 && (
                                  <p className="mt-1 text-brand-indigo">
                                    {rest.join(":").trim()}
                                  </p>
                                )}
                              </div>
                            );
                          }
                          return (
                            <div
                              key={`${ch.feature_name}-${idx}`}
                              className="rounded-lg border border-brand-mist/50 bg-white p-3 text-xs"
                            >
                              <p className="font-mono font-bold text-brand-navy">
                                {ch.feature_name}
                              </p>
                              <p className="mt-1 text-brand-indigo">
                                {ch.description}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </Card>

              <Card className="space-y-4">
                <div className="flex items-center gap-2">
                  <Briefcase className="h-5 w-5 text-brand-indigo" />
                  <h3 className="text-base font-bold text-brand-navy">
                    Strategic Business Recommendations (Cluster{" "}
                    {activeProfile.cluster_label})
                  </h3>
                </div>

                {recommendMutation.error && (
                  <ErrorAlert
                    error={recommendMutation.error}
                    title="Recommendation Generation Failed"
                  />
                )}

                <div className="space-y-3 rounded-xl border border-brand-mist/50 bg-brand-canvas/40 p-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-brand-navy">
                      Business Context
                    </label>
                    <input
                      type="text"
                      value={businessContext}
                      onChange={(e) => setBusinessContext(e.target.value)}
                      className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 text-xs text-brand-navy"
                    />
                  </div>

                  <div>
                    <span className="mb-1 block text-xs font-semibold text-brand-navy">
                      Recommendation Scope
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {SCOPE_OPTIONS.map((sc) => {
                        const active = selectedScopes.includes(sc);
                        return (
                          <button
                            key={sc}
                            type="button"
                            onClick={() => toggleScope(sc)}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                              active
                                ? "border-brand-navy bg-brand-navy text-white"
                                : "border-brand-mist bg-white text-brand-navy hover:bg-brand-canvas"
                            }`}
                          >
                            {sc}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <Button
                    size="sm"
                    disabled={
                      recommendMutation.isPending || selectedScopes.length === 0
                    }
                    onClick={() => handleRecommend(activeProfile.cluster_label)}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {recommendMutation.isPending
                        ? "Generating Strategy..."
                        : "Generate Recommendations"}
                    </span>
                  </Button>
                </div>

                {activeRecommendation &&
                  activeRecommendation.recommendations?.length > 0 && (
                    <div className="space-y-3">
                      {activeRecommendation.recommendations.map((rec, idx) => {
                        const heading =
                          rec.feature_name
                            ? `${rec.feature_name}${rec.observed_pattern ? ` (${rec.observed_pattern.toUpperCase()})` : ""}`
                            : rec.title ?? `Recommendation #${idx + 1}`;
                        const bodyText =
                          rec.recommendation ?? rec.description ?? "";

                        return (
                          <div
                            key={`${heading}-${idx}`}
                            className="space-y-2 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="font-mono font-bold text-brand-navy">
                                {idx + 1}. {heading}
                              </p>
                              {rec.evidence?.difference_in_standard_deviations !==
                                undefined && (
                                <span className="rounded-full bg-brand-navy/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-brand-navy">
                                  z ={" "}
                                  {rec.evidence.difference_in_standard_deviations > 0
                                    ? "+"
                                    : ""}
                                  {formatNumber(
                                    rec.evidence.difference_in_standard_deviations,
                                    2
                                  )}
                                  σ
                                </span>
                              )}
                            </div>

                            {rec.evidence?.statement && (
                              <div className="rounded-lg border border-brand-mist/50 bg-white/80 px-3 py-2 text-[11px] text-brand-navy/90">
                                <p>{rec.evidence.statement}</p>
                                {rec.evidence.cluster_mean !== undefined &&
                                  rec.evidence.dataset_mean !== undefined && (
                                    <p className="mt-1 font-mono text-[10px] text-brand-indigo">
                                      Cluster Mean:{" "}
                                      <strong>
                                        {formatNumber(rec.evidence.cluster_mean, 4)}
                                      </strong>{" "}
                                      • Dataset Mean:{" "}
                                      <strong>
                                        {formatNumber(rec.evidence.dataset_mean, 4)}
                                      </strong>
                                    </p>
                                  )}
                              </div>
                            )}

                            <p className="leading-relaxed text-brand-navy">
                              {bodyText}
                            </p>

                            {rec.scope && (
                              <p className="text-[10px] italic text-brand-indigo">
                                Scope: {rec.scope}
                              </p>
                            )}
                          </div>
                        );
                      })}

                      {activeRecommendation.limitations &&
                        activeRecommendation.limitations.length > 0 && (
                          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-[11px] text-amber-900">
                            <p className="font-semibold">
                              Governance & Analytical Limitations:
                            </p>
                            <ul className="mt-1 list-disc space-y-0.5 pl-4">
                              {activeRecommendation.limitations.map(
                                (lim, i) => (
                                  <li key={i}>{lim}</li>
                                )
                              )}
                            </ul>
                          </div>
                        )}
                    </div>
                  )}
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}