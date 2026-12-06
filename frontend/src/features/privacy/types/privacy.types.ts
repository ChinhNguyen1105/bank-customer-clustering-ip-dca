import { PaginationParams } from "@/types/api.types";
import { TaskStatus } from "@/types/common.types";

/** §16.1 POST /datasets/{dataset_id}/privacy/validate-features */
export interface PrivacyValidationRules {
  check_direct_identifiers: boolean;
  check_sensitive_attributes: boolean;
}

export interface ValidateFeaturesPayload {
  features: string[];
  rules: PrivacyValidationRules;
}

export interface FeaturePrivacyFinding {
  feature_name: string;
  classification:
    | "DIRECT_IDENTIFIER"
    | "SENSITIVE_ATTRIBUTE"
    | "NON_DIRECT_IDENTIFIER"
    | string;
  is_allowed: boolean;
  recommendation: string;
}

export interface SensitiveFeatureValidationResult {
  dataset_id: string | number;
  assessment_id?: number;
  validation_status?: "PASSED" | "WARNING" | string;
  results: FeaturePrivacyFinding[];
  warnings?: string[];
}

/** §16.2 POST /datasets/{dataset_id}/privacy/anonymize */
export type AnonymizationMethod = "MASK" | "HASH" | "DROP";

export interface AnonymizeDatasetPayload {
  columns: string[];
  method: AnonymizationMethod;
  options?: {
    preserve_original?: boolean;
  };
}

export interface AnonymizeDatasetResponse {
  dataset_id: string | number;
  run_id?: number;
  status: TaskStatus | string;
  message: string;
}

/** §16.3 - §16.4 GET / PUT /privacy/retention-policy */
export interface RetentionPolicy {
  policy_id?: number;
  retention_days: number;
  auto_delete: boolean;
  apply_to_datasets?: boolean;
  apply_to_experiments?: boolean;
  anonymize_on_export: boolean;
  configured?: boolean;
}

export interface UpdateRetentionPolicyPayload {
  retention_days: number;
  auto_delete: boolean;
  anonymize_on_export: boolean;
}

/** POST /privacy/retention-policy/apply */
export interface ApplyRetentionResponse {
  deleted: number;
  skipped: number;
  message?: string;
  cutoff?: string;
}

/** §16.5 GET /privacy/audits */
export interface PrivacyAuditRecord {
  audit_id: string | number;
  action: string;
  entity_type: string;
  entity_id: string | number;
  status: string;
  created_at: string | null;
}

export interface AuditListParams
  extends Pick<PaginationParams, "page" | "page_size"> {
  action?: string;
  entity_type?: string;
  entity_id?: number;
}
