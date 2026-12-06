import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/queryKeys";
import { useTaskPolling } from "@/hooks/useTaskPolling";
import { preprocessingApi } from "../api/preprocessing.api";
import {
  CreatePreprocessingConfigPayload,
  PreprocessingRun,
} from "../types/preprocessing.types";

export function useDatasetFeatures(datasetId: string | null) {
  return useQuery({
    queryKey: queryKeys.datasets.features(datasetId ?? ""),
    queryFn: () => preprocessingApi.getFeatures(datasetId!),
    enabled: Boolean(datasetId),
  });
}

export function usePreprocessingConfigs(datasetId: string | null) {
  return useQuery({
    queryKey: queryKeys.preprocessing.configs(datasetId ?? ""),
    queryFn: () => preprocessingApi.listConfigs(datasetId!),
    enabled: Boolean(datasetId),
  });
}

export function useCreatePreprocessingConfig(datasetId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePreprocessingConfigPayload) =>
      preprocessingApi.createConfig(datasetId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.preprocessing.configs(datasetId),
      });
    },
  });
}

export function useDeletePreprocessingConfig(datasetId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (configId: string) => preprocessingApi.deleteConfig(configId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.preprocessing.configs(datasetId),
      });
    },
  });
}

export function useExecutePreprocessingRun(datasetId: string) {
  return useMutation({
    mutationFn: (preprocessingConfigId: string) =>
      preprocessingApi.executeRun(datasetId, preprocessingConfigId),
  });
}

export function usePreprocessingRunPolling(
  runId: string | null,
  onComplete?: (run: PreprocessingRun) => void
) {
  return useTaskPolling<PreprocessingRun>({
    queryKey: queryKeys.preprocessing.run(runId ?? ""),
    fetcher: () => preprocessingApi.getRunStatus(runId!),
    enabled: Boolean(runId),
    intervalMs: 1500,
    onComplete,
  });
}

export function usePreprocessedPreview(
  runId: string | null,
  enabled: boolean,
  params?: { limit?: number; offset?: number }
) {
  return useQuery({
    queryKey: queryKeys.preprocessing.runPreview(
      runId ?? "",
      params as Record<string, unknown>
    ),
    queryFn: () => preprocessingApi.previewRun(runId!, params),
    enabled: Boolean(runId) && enabled,
  });
}
export function usePreprocessingRuns(datasetId: string) {
  return useQuery({
    queryKey: ["preprocessing", "runs", datasetId] as const,
    queryFn: async () => {
      const normalizedMap = new Map<
        string,
        { run_id: string; status: string; output_rows: number | null }
      >();

      try {
        const expRes = await http.getPaginated<Record<string, unknown>>("/experiments", {
          params: { dataset_id: datasetId, page: 1, page_size: 50 },
        });
        for (const exp of expRes.data ?? []) {
          const runId = String(exp.preprocessing_run_id ?? "").trim();
          if (runId && !normalizedMap.has(runId)) {
            normalizedMap.set(runId, {
              run_id: runId,
              status: "COMPLETED",
              output_rows: null,
            });
          }
        }
      } catch {
        // Ignore
      }

      return Array.from(normalizedMap.values());
    },
    enabled: Boolean(datasetId),
    retry: false,
  });
}