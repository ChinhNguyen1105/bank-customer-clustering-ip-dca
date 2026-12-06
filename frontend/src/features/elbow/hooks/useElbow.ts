import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/queryKeys";
import { useTaskPolling } from "@/hooks/useTaskPolling";
import { elbowApi } from "../api/elbow.api";
import {
  CreateElbowSearchPayload,
  ElbowListParams,
  ElbowProgress,
} from "../types/elbow.types";

export function useElbowList(params?: ElbowListParams) {
  return useQuery({
    queryKey: queryKeys.elbow.list(params as Record<string, unknown>),
    queryFn: () => elbowApi.list(params),
  });
}

export function useCreateElbowSearch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateElbowSearchPayload) => elbowApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.elbow.all });
    },
  });
}

export function useCancelElbowSearch(elbowId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => elbowApi.cancel(elbowId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.elbow.progress(elbowId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.elbow.all });
    },
  });
}

export function useElbowProgressPolling(
  elbowId: string | null,
  onComplete?: (progress: ElbowProgress) => void
) {
  const queryClient = useQueryClient();
  return useTaskPolling<ElbowProgress>({
    queryKey: queryKeys.elbow.progress(elbowId ?? ""),
    fetcher: () => elbowApi.getProgress(elbowId!),
    enabled: Boolean(elbowId),
    intervalMs: 1500,
    onComplete: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.elbow.all });
      if (elbowId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.elbow.results(elbowId) });
        queryClient.invalidateQueries({ queryKey: queryKeys.elbow.chart(elbowId) });
      }
      onComplete?.(data);
    },
  });
}

export function useElbowResults(elbowId: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.elbow.results(elbowId ?? ""),
    queryFn: () => elbowApi.getResults(elbowId!),
    enabled: Boolean(elbowId) && enabled,
  });
}

export function useElbowChart(elbowId: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.elbow.chart(elbowId ?? ""),
    queryFn: async () => {
      try {
        return await elbowApi.getChart(elbowId!);
      } catch (err: unknown) {
        const status = (err as { statusCode?: number })?.statusCode;
        if (status === 404) return null;
        throw err;
      }
    },
    enabled: Boolean(elbowId) && enabled,
    retry: false,
  });
}

export function useSelectOptimalK(elbowId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (selectedK: number) => elbowApi.selectK(elbowId, selectedK),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.elbow.results(elbowId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.elbow.all });
    },
  });
}