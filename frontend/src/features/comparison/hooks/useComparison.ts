import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/queryKeys";
import { comparisonApi } from "../api/comparison.api";
import {
  ComparisonListParams,
  CreateComparisonPayload,
  SupportedAlgorithm,
} from "../types/comparison.types";

const DEFAULT_SUPPORTED_ALGORITHMS: SupportedAlgorithm[] = [
  {
    algorithm_code: "IP_DCA",
    name: "IP-DCA (Iterative Proximal Difference-of-Convex)",
    supported: true,
    default_parameters: { t: 1.0, tol: 0.0001, n_init: 10, max_iter: 300 },
  },
  {
    algorithm_code: "KMEANS",
    name: "K-Means Clustering",
    supported: true,
    default_parameters: { n_init: 10, max_iter: 300, random_state: 42 },
  },
];

function normalizeSupportedAlgorithms(raw: unknown): SupportedAlgorithm[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && Array.isArray((raw as { algorithms?: unknown }).algorithms)
    ? (raw as { algorithms: unknown[] }).algorithms
    : [];

  if (list.length === 0) return DEFAULT_SUPPORTED_ALGORITHMS;

  return list.map((item) => {
    if (typeof item === "string") {
      return {
        algorithm_code: item,
        name: item,
        supported: true,
      };
    }
    const obj = item as Record<string, unknown>;
    const code = String(obj.algorithm_code ?? obj.code ?? obj.id ?? "UNKNOWN");
    return {
      algorithm_code: code,
      name: String(obj.name ?? obj.display_name ?? code),
      description: obj.description ? String(obj.description) : undefined,
      supported: obj.supported !== undefined ? Boolean(obj.supported) : true,
      default_parameters:
        (obj.default_parameters as Record<string, unknown> | undefined) ?? undefined,
    };
  });
}

export function useSupportedAlgorithms() {
  return useQuery({
    queryKey: queryKeys.comparison.supported(),
    queryFn: async () => {
      try {
        const res = await comparisonApi.getSupportedAlgorithms();
        return normalizeSupportedAlgorithms(res);
      } catch {
        return DEFAULT_SUPPORTED_ALGORITHMS;
      }
    },
    retry: false,
  });
}

export function useComparisonList(params?: ComparisonListParams) {
  return useQuery({
    queryKey: queryKeys.comparison.list(params as Record<string, unknown>),
    queryFn: () => comparisonApi.list(params),
    retry: false,
  });
}

export function useCreateComparison() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateComparisonPayload) =>
      comparisonApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.comparison.all });
    },
  });
}

export function useCancelComparison() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (comparisonId: string) => comparisonApi.cancel(comparisonId),
    onSuccess: (_, comparisonId) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.comparison.progress(comparisonId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.comparison.all });
    },
  });
}

export function useComparisonResults(comparisonId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.comparison.results(comparisonId),
    queryFn: () => comparisonApi.getResults(comparisonId),
    enabled: Boolean(comparisonId) && enabled,
  });
}