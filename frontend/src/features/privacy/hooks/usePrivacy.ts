import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/queryKeys";
import { privacyApi } from "../api/privacy.api";
import {
  AnonymizeDatasetPayload,
  AuditListParams,
  UpdateRetentionPolicyPayload,
  ValidateFeaturesPayload,
} from "../types/privacy.types";

/** §16.3 GET /privacy/retention-policy */
export function useRetentionPolicy() {
  return useQuery({
    queryKey: queryKeys.privacy.policy(),
    queryFn: () => privacyApi.getRetentionPolicy(),
  });
}

/** §16.4 PUT /privacy/retention-policy */
export function useUpdateRetentionPolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateRetentionPolicyPayload) =>
      privacyApi.updateRetentionPolicy(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.privacy.policy(), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.privacy.all });
    },
  });
}

/** POST /privacy/retention-policy/apply */
export function useApplyRetentionPolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => privacyApi.applyRetentionPolicy(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.datasets.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.privacy.all });
    },
  });
}

/** §16.5 GET /privacy/audits */
export function usePrivacyAudits(params?: AuditListParams) {
  return useQuery({
    queryKey: queryKeys.privacy.audits(params as Record<string, unknown>),
    queryFn: () => privacyApi.listAudits(params),
  });
}

/** §16.1 POST /datasets/{dataset_id}/privacy/validate-features */
export function useValidatePrivacyFeatures(datasetId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ValidateFeaturesPayload) =>
      privacyApi.validateFeatures(datasetId!, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.privacy.all });
    },
  });
}

/** §16.2 POST /datasets/{dataset_id}/privacy/anonymize */
export function useAnonymizeDataset(datasetId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AnonymizeDatasetPayload) =>
      privacyApi.anonymizeDataset(datasetId!, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.datasets.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.privacy.all });
    },
  });
}
