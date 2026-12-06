import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { clusterAnalysisApi } from "../api/clusterAnalysis.api";
import {
  ClusterFeatureStat,
  ClusterProfileDetail,
  ExportClusterReportPayload,
  GenerateClusterProfilesPayload,
  RecommendClusterPayload,
} from "../types/clusterAnalysis.types";

function is404(err: unknown): boolean {
  const status =
    (err as { statusCode?: number; status?: number; response?: { status?: number } })?.statusCode ??
    (err as { status?: number })?.status ??
    (err as { response?: { status?: number } })?.response?.status;
  return (
    status === 404 ||
    (err instanceof Error && err.message.toLowerCase().includes("not found"))
  );
}

export function normalizeProfilesList(raw: unknown): ClusterProfileDetail[] {
  let list: ClusterProfileDetail[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (raw && typeof raw === "object" && Array.isArray((raw as { profiles?: unknown[] }).profiles)) {
    list = (raw as { profiles: ClusterProfileDetail[] }).profiles;
  }

  return list.map((p) => {
    const rawStats = Array.isArray(p.feature_statistics)
      ? p.feature_statistics
      : Array.isArray(p.features)
      ? p.features
      : [];

    const normalizedFeatures: ClusterFeatureStat[] = rawStats.map((f) => ({
      ...f,
      std: f.standard_deviation ?? f.std ?? null,
    }));

    return {
      ...p,
      features: normalizedFeatures,
      feature_statistics: normalizedFeatures,
    };
  });
}

export function useClusterProfiles(experimentId: string) {
  return useQuery({
    queryKey: ["clusterAnalysis", "profiles", experimentId] as const,
    queryFn: async (): Promise<ClusterProfileDetail[]> => {
      try {
        const res = await clusterAnalysisApi.list(experimentId);
        return normalizeProfilesList(res);
      } catch {
        return [];
      }
    },
    enabled: Boolean(experimentId),
    retry: false,
  });
}

export function useGenerateClusterProfiles(experimentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: GenerateClusterProfilesPayload) => {
      try {
        const res = await clusterAnalysisApi.generate(experimentId, payload);
        return normalizeProfilesList(res);
      } catch (err) {
        if (is404(err)) return null;
        throw err;
      }
    },
    onSuccess: (normalizedProfiles) => {
      if (normalizedProfiles && normalizedProfiles.length > 0) {
        queryClient.setQueryData(
          ["clusterAnalysis", "profiles", experimentId],
          normalizedProfiles
        );
      } else {
        queryClient.invalidateQueries({
          queryKey: ["clusterAnalysis", "profiles", experimentId],
        });
      }
    },
  });
}

export function useInterpretCluster(experimentId: string) {
  return useMutation({
    mutationFn: async ({
      clusterLabel,
      includeFeatureComparison = true,
    }: {
      clusterLabel: number;
      includeFeatureComparison?: boolean;
    }) => {
      try {
        return await clusterAnalysisApi.interpret(
          experimentId,
          clusterLabel,
          includeFeatureComparison
        );
      } catch (err) {
        if (is404(err)) return null;
        throw err;
      }
    },
  });
}

export function useRecommendCluster(experimentId: string) {
  return useMutation({
    mutationFn: async ({
      clusterLabel,
      payload,
    }: {
      clusterLabel: number;
      payload: RecommendClusterPayload;
    }) => {
      try {
        return await clusterAnalysisApi.recommend(experimentId, clusterLabel, payload);
      } catch (err) {
        if (is404(err)) return null;
        throw err;
      }
    },
  });
}

export function useExportClusterReport(experimentId: string) {
  return useMutation({
    mutationFn: async (payload: ExportClusterReportPayload) => {
      try {
        return await clusterAnalysisApi.exportReport(experimentId, payload);
      } catch (err) {
        if (is404(err)) return null;
        throw err;
      }
    },
  });
}