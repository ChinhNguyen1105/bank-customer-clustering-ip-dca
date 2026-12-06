import { http } from "@/lib/api/axios";
import { ENDPOINTS } from "@/lib/api/endpoints";
import {
  AnonymizeDatasetPayload,
  AnonymizeDatasetResponse,
  ApplyRetentionResponse,
  AuditListParams,
  PrivacyAuditRecord,
  RetentionPolicy,
  SensitiveFeatureValidationResult,
  UpdateRetentionPolicyPayload,
  ValidateFeaturesPayload,
} from "../types/privacy.types";

/**
 * Backend privacy routes declare `dataset_id: int` while dataset endpoints
 * expose public IDs as `ds_<id>`. Normalize before calling privacy routes.
 */
function toNumericDatasetId(datasetId: string): string {
  return String(datasetId).replace(/^ds_/, "");
}

export const privacyApi = {
  /** §16.1 Validate Sensitive Features */
  validateFeatures: (datasetId: string, payload: ValidateFeaturesPayload) =>
    http.post<SensitiveFeatureValidationResult, ValidateFeaturesPayload>(
      ENDPOINTS.DATASETS.PRIVACY_VALIDATE(toNumericDatasetId(datasetId)),
      payload
    ),

  /** §16.2 Anonymize Dataset (202 Accepted) */
  anonymizeDataset: (datasetId: string, payload: AnonymizeDatasetPayload) =>
    http.post<AnonymizeDatasetResponse, AnonymizeDatasetPayload>(
      ENDPOINTS.DATASETS.PRIVACY_ANONYMIZE(toNumericDatasetId(datasetId)),
      payload
    ),

  /** §16.3 Get Data Retention Policy */
  getRetentionPolicy: () =>
    http.get<RetentionPolicy>(ENDPOINTS.PRIVACY.RETENTION_POLICY),

  /** §16.4 Update Data Retention Policy */
  updateRetentionPolicy: (payload: UpdateRetentionPolicyPayload) =>
    http.put<RetentionPolicy, UpdateRetentionPolicyPayload>(
      ENDPOINTS.PRIVACY.RETENTION_POLICY,
      payload
    ),

  /** Apply Retention Policy immediately */
  applyRetentionPolicy: () =>
    http.post<ApplyRetentionResponse>(
      ENDPOINTS.PRIVACY.RETENTION_POLICY_APPLY,
      {}
    ),

  /** §16.5 View Privacy Audit Logs */
  listAudits: (params?: AuditListParams) =>
    http.get<PrivacyAuditRecord[]>(ENDPOINTS.PRIVACY.AUDITS, { params }),
};
