import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/queryKeys";
import { evaluationApi } from "../api/evaluation.api";
import {
  CompareExperimentsPayload,
  RunEvaluationPayload,
} from "../types/evaluation.types";

function isNotFoundError(err: unknown): boolean {
  const status =
    (err as { statusCode?: number; status?: number; response?: { status?: number } })?.statusCode ??
    (err as { status?: number })?.status ??
    (err as { response?: { status?: number } })?.response?.status;
  return (
    status === 404 ||
    (err instanceof Error && err.message.toLowerCase().includes("not found"))
  );
}

export function useExperimentEvaluations(experimentId: string | null) {
  return useQuery({
    queryKey: queryKeys.evaluation.metrics(experimentId ?? ""),
    queryFn: async () => {
      try {
        const res = await evaluationApi.getEvaluations(experimentId!);
        if (Array.isArray(res)) {
          return res.length > 0 ? res[res.length - 1] : null;
        }
        return res;
      } catch (err: unknown) {
        if (isNotFoundError(err)) return null;
        throw err;
      }
    },
    enabled: Boolean(experimentId),
    retry: false,
  });
}

export function useRunEvaluation(experimentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload?: RunEvaluationPayload) =>
      evaluationApi.runEvaluation(experimentId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.evaluation.metrics(experimentId),
      });
    },
  });
}

export function useProjectionVisualization(
  experimentId: string | null,
  method = "PCA",
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.evaluation.projection(experimentId ?? "", method),
    queryFn: async () => {
      try {
        return await evaluationApi.getProjection(experimentId!, method);
      } catch (err: unknown) {
        if (isNotFoundError(err)) return null;
        throw err;
      }
    },
    enabled: Boolean(experimentId) && enabled,
    retry: false,
  });
}

export function useClusterSizesVisualization(
  experimentId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.evaluation.clusterSizes(experimentId ?? ""),
    queryFn: async () => {
      try {
        return await evaluationApi.getClusterSizes(experimentId!);
      } catch (err: unknown) {
        if (isNotFoundError(err)) return null;
        throw err;
      }
    },
    enabled: Boolean(experimentId) && enabled,
    retry: false,
  });
}

export function useCentroidProfileVisualization(
  experimentId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.evaluation.centroidProfile(experimentId ?? ""),
    queryFn: async () => {
      try {
        return await evaluationApi.getCentroidProfile(experimentId!);
      } catch (err: unknown) {
        if (isNotFoundError(err)) return null;
        throw err;
      }
    },
    enabled: Boolean(experimentId) && enabled,
    retry: false,
  });
}

export function useClusterAssignments(
  experimentId: string | null,
  params?: { cluster_label?: number; cluster?: number; page?: number; page_size?: number },
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.evaluation.assignments(
      experimentId ?? "",
      params as Record<string, unknown>
    ),
    queryFn: async () => {
      try {
        return await evaluationApi.getAssignments(experimentId!, params);
      } catch (err: unknown) {
        if (isNotFoundError(err)) {
          return {
            success: true as const,
            data: [],
            pagination: { page: 1, page_size: 15, total_items: 0, total_pages: 1 },
          };
        }
        throw err;
      }
    },
    enabled: Boolean(experimentId) && enabled,
    retry: false,
  });
}

export function useCompareExperiments() {
  return useMutation({
    mutationFn: (payload: CompareExperimentsPayload) =>
      evaluationApi.compareExperiments(payload),
  });
}
