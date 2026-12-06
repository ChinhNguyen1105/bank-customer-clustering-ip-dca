import { useQuery } from "@tanstack/react-query";
import { visualizationApi } from "../api/visualization.api";

export function usePcaProjection(
  experimentId: string,
  params: { dimensions: 2 | 3; sample_size?: number },
  enabled = true
) {
  return useQuery({
    queryKey: ["visualization", "pca", experimentId, params] as const,
    queryFn: async () => {
      try {
        return await visualizationApi.getPca(experimentId, params);
      } catch {
        return await visualizationApi.getClusters(experimentId, {
          method: "PCA",
          dimensions: params.dimensions,
          sample_size: params.sample_size,
        });
      }
    },
    enabled: Boolean(experimentId) && enabled,
    retry: false,
  });
}

export function useClusterDistribution(experimentId: string, enabled = true) {
  return useQuery({
    queryKey: ["visualization", "distribution", experimentId] as const,
    queryFn: () => visualizationApi.getDistribution(experimentId),
    enabled: Boolean(experimentId) && enabled,
    retry: false,
  });
}

export function useClusterCenters(experimentId: string, enabled = true) {
  return useQuery({
    queryKey: ["visualization", "centers", experimentId] as const,
    queryFn: () => visualizationApi.getClusterCenters(experimentId),
    enabled: Boolean(experimentId) && enabled,
    retry: false,
  });
}

export function useLabelComparison(
  experimentId: string,
  targetColumn: string,
  enabled = true
) {
  return useQuery({
    queryKey: ["visualization", "label-comparison", experimentId, targetColumn] as const,
    queryFn: () => visualizationApi.getLabelComparison(experimentId, targetColumn),
    enabled: Boolean(experimentId) && Boolean(targetColumn.trim()) && enabled,
    retry: false,
  });
}