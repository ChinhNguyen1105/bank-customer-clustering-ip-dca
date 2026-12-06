"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  FileCheck2,
  Lock,
  Play,
  Save,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import { useDatasetList } from "@/features/datasets/hooks/useDatasets";
import { useDatasetFeatures } from "@/features/preprocessing/hooks/usePreprocessing";
import {
  useAnonymizeDataset,
  useApplyRetentionPolicy,
  usePrivacyAudits,
  useRetentionPolicy,
  useUpdateRetentionPolicy,
  useValidatePrivacyFeatures,
} from "../hooks/usePrivacy";
import {
  AnonymizationMethod,
  FeaturePrivacyFinding,
  PrivacyValidationRules,
  UpdateRetentionPolicyPayload,
} from "../types/privacy.types";

const DEFAULT_POLICY: UpdateRetentionPolicyPayload = {
  retention_days: 365,
  auto_delete: false,
  anonymize_on_export: true,
};

export function PrivacyPage() {
  const { activeDatasetId, setActiveDatasetId } = useWorkspaceStore();

  const { data: datasetListRes } = useDatasetList({ page: 1, page_size: 50 });
  const datasets = datasetListRes?.data ?? [];

  const { data: featureList = [] } = useDatasetFeatures(activeDatasetId);

  // §16.1 Validate Sensitive Features state
  const [rules, setRules] = useState<PrivacyValidationRules>({
    check_direct_identifiers: true,
    check_sensitive_attributes: true,
  });
  const [scanResults, setScanResults] = useState<FeaturePrivacyFinding[]>([]);
  const [scanWarnings, setScanWarnings] = useState<string[]>([]);
  const [scanStatus, setScanStatus] = useState<string | null>(null);

  // §16.2 Anonymization state
  const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
  const [anonymizeMethod, setAnonymizeMethod] =
    useState<AnonymizationMethod>("MASK");
  const [preserveOriginal, setPreserveOriginal] = useState(true);
  const [anonymizeSuccess, setAnonymizeSuccess] = useState<string | null>(null);

  // §16.3 - §16.4 Retention Policy state
  const [policyForm, setPolicyForm] =
    useState<UpdateRetentionPolicyPayload>(DEFAULT_POLICY);
  const [policyNotice, setPolicyNotice] = useState<string | null>(null);

  // §16.5 Audit filter state
  const [auditActionFilter, setAuditActionFilter] = useState<string>("");
  const [auditPage, setAuditPage] = useState(1);

  const { data: policyData } = useRetentionPolicy();
  useEffect(() => {
    if (policyData) {
      setPolicyForm({
        retention_days: policyData.retention_days,
        auto_delete: policyData.auto_delete,
        anonymize_on_export: policyData.anonymize_on_export,
      });
    }
  }, [policyData]);

  const { data: audits = [], isLoading: isAuditsLoading } = usePrivacyAudits({
    action: auditActionFilter || undefined,
    page: auditPage,
    page_size: 15,
  });

  const validateMutation = useValidatePrivacyFeatures(activeDatasetId);
  const anonymizeMutation = useAnonymizeDataset(activeDatasetId);
  const policyMutation = useUpdateRetentionPolicy();
  const applyPolicyMutation = useApplyRetentionPolicy();

  const handleValidate = () => {
    if (!activeDatasetId || featureList.length === 0) return;
    validateMutation.mutate(
      {
        features: featureList.map((f) => f.name),
        rules,
      },
      {
        onSuccess: (res) => {
          setScanResults(res.results);
          setScanWarnings(res.warnings ?? []);
          setScanStatus(res.validation_status ?? null);
          const flagged = res.results
            .filter((r) => !r.is_allowed)
            .map((r) => r.feature_name);
          setSelectedColumns(flagged);
        },
      }
    );
  };

  const handleAnonymize = () => {
    if (!activeDatasetId || selectedColumns.length === 0) return;
    setAnonymizeSuccess(null);
    anonymizeMutation.mutate(
      {
        columns: selectedColumns,
        method: anonymizeMethod,
        options: { preserve_original: preserveOriginal },
      },
      {
        onSuccess: (res) => {
          setAnonymizeSuccess(
            `${res.message} (Status: ${res.status}${res.run_id ? `, Run #${res.run_id}` : ""}). A derived dataset copy is created without overwriting the original.`
          );
        },
      }
    );
  };

  const handleSavePolicy = () => {
    setPolicyNotice(null);
    policyMutation.mutate(policyForm, {
      onSuccess: () => {
        setPolicyNotice("Data retention policy updated.");
      },
    });
  };

  const handleApplyRetention = () => {
    setPolicyNotice(null);
    applyPolicyMutation.mutate(undefined, {
      onSuccess: (res) => {
        setPolicyNotice(
          res.message ||
            `Retention applied: ${res.deleted} dataset(s) deleted, ${res.skipped} skipped (active experiments).`
        );
      },
    });
  };

  const toggleColumn = (col: string) => {
    setSelectedColumns((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const flaggedCount = scanResults.filter((r) => !r.is_allowed).length;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Data Privacy, PII Governance & Compliance"
        description="Validate sensitive features, anonymize PII into derived datasets, and enforce retention & audit policies."
        badge="UC59–UC61"
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Left Column: §16.1 Validate Features & §16.2 Anonymize Dataset */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-brand-indigo" />
                <h2 className="text-base font-bold text-brand-navy">
                  Sensitive Feature & PII Scanner (§16.1)
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={activeDatasetId ?? ""}
                  onChange={(e) => {
                    setActiveDatasetId(e.target.value || null);
                    setScanResults([]);
                    setScanWarnings([]);
                    setScanStatus(null);
                    setSelectedColumns([]);
                    setAnonymizeSuccess(null);
                  }}
                  className="h-9 rounded-lg border border-brand-mist bg-white px-3 text-xs text-brand-navy"
                >
                  <option value="">-- Select Dataset --</option>
                  {datasets.map((ds) => (
                    <option key={ds.dataset_id} value={ds.dataset_id}>
                      {ds.name} ({ds.dataset_id})
                    </option>
                  ))}
                </select>

                <Button
                  size="sm"
                  disabled={
                    !activeDatasetId ||
                    featureList.length === 0 ||
                    validateMutation.isPending
                  }
                  onClick={handleValidate}
                >
                  <FileCheck2 className="h-3.5 w-3.5" />
                  <span>
                    {validateMutation.isPending ? "Scanning..." : "Validate Features"}
                  </span>
                </Button>
              </div>
            </div>

            {/* Validation Rules (§16.1) */}
            <div className="flex flex-wrap items-center gap-5 rounded-lg border border-brand-mist/50 bg-brand-canvas/40 px-3 py-2 text-xs text-brand-navy">
              <span className="font-semibold text-brand-indigo">Rules:</span>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={rules.check_direct_identifiers}
                  onChange={(e) =>
                    setRules((r) => ({
                      ...r,
                      check_direct_identifiers: e.target.checked,
                    }))
                  }
                  className="h-3.5 w-3.5 rounded border-brand-mist accent-brand-navy"
                />
                <span>Check direct identifiers</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={rules.check_sensitive_attributes}
                  onChange={(e) =>
                    setRules((r) => ({
                      ...r,
                      check_sensitive_attributes: e.target.checked,
                    }))
                  }
                  className="h-3.5 w-3.5 rounded border-brand-mist accent-brand-navy"
                />
                <span>Check sensitive attributes</span>
              </label>
            </div>

            {validateMutation.error && (
              <ErrorAlert
                error={validateMutation.error}
                title="Privacy Validation Failed"
              />
            )}

            {scanStatus && (
              <div
                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                  scanStatus === "PASSED"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                <div className="flex items-center gap-2">
                  {scanStatus === "PASSED" ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 text-amber-600" />
                  )}
                  <span>
                    {flaggedCount > 0
                      ? `Detected ${flaggedCount} sensitive/identifier column(s) requiring anonymization or exclusion.`
                      : "No direct identifiers or sensitive attributes flagged."}
                  </span>
                </div>
                <span className="font-mono font-bold">{scanStatus}</span>
              </div>
            )}

            {scanWarnings.length > 0 && (
              <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                {scanWarnings.map((w) => (
                  <div key={w} className="flex items-start gap-1.5">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            {scanResults.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-brand-mist/50">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                      <th className="px-4 py-2.5 font-semibold">Feature</th>
                      <th className="px-4 py-2.5 font-semibold">Classification</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                      <th className="px-4 py-2.5 font-semibold">Recommendation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-mist/30 bg-white">
                    {scanResults.map((row) => (
                      <tr key={row.feature_name}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-brand-navy">
                          {row.feature_name}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px]">
                          <span
                            className={`rounded px-2 py-0.5 font-semibold ${
                              row.is_allowed
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {row.classification}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          {row.is_allowed ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Allowed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                              <ShieldAlert className="h-3.5 w-3.5" /> Flagged
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-brand-indigo">
                          {row.recommendation}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* §16.2 Dataset Anonymization */}
          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <EyeOff className="h-5 w-5 text-brand-indigo" />
              <h2 className="text-base font-bold text-brand-navy">
                Dataset Column Anonymization (§16.2)
              </h2>
            </div>

            {anonymizeMutation.error && (
              <ErrorAlert
                error={anonymizeMutation.error}
                title="Anonymization Failed"
              />
            )}

            {anonymizeSuccess && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                {anonymizeSuccess}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-navy">
                  Anonymization Method
                </label>
                <select
                  value={anonymizeMethod}
                  onChange={(e) =>
                    setAnonymizeMethod(e.target.value as AnonymizationMethod)
                  }
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                >
                  <option value="MASK">MASK (Partial Character Redaction)</option>
                  <option value="HASH">HASH (SHA-256 Pseudonymization)</option>
                  <option value="DROP">DROP (Permanent Column Removal)</option>
                </select>
              </div>

              <div className="flex items-end pb-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-brand-navy">
                  <input
                    type="checkbox"
                    checked={preserveOriginal}
                    onChange={(e) => setPreserveOriginal(e.target.checked)}
                    className="h-4 w-4 rounded border-brand-mist accent-brand-navy"
                  />
                  <span>Preserve original dataset (create derived CSV)</span>
                </label>
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-brand-navy">
                Target Columns ({selectedColumns.length} selected)
              </span>
              {featureList.length === 0 ? (
                <p className="text-xs text-brand-indigo">
                  Select a dataset above to inspect available columns.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {featureList.map((f) => {
                    const active = selectedColumns.includes(f.name);
                    return (
                      <button
                        key={f.name}
                        type="button"
                        onClick={() => toggleColumn(f.name)}
                        className={`rounded-lg border px-2.5 py-1 font-mono text-xs transition-colors ${
                          active
                            ? "border-brand-navy bg-brand-navy text-white"
                            : "border-brand-mist bg-white text-brand-navy hover:bg-brand-canvas"
                        }`}
                      >
                        {f.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <Button
              disabled={
                !activeDatasetId ||
                selectedColumns.length === 0 ||
                anonymizeMutation.isPending
              }
              onClick={handleAnonymize}
            >
              <Lock className="h-3.5 w-3.5" />
              <span>
                {anonymizeMutation.isPending
                  ? "Submitting Task..."
                  : `Apply ${anonymizeMethod} Anonymization`}
              </span>
            </Button>
          </Card>
        </div>

        {/* Right Column: §16.3-§16.4 Retention Policy & §16.5 Audit Trail */}
        <div className="space-y-6">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-brand-indigo" />
                <h2 className="text-base font-bold text-brand-navy">
                  Retention Policy (§16.3–16.4)
                </h2>
              </div>
              {policyData?.configured === false && (
                <span className="rounded bg-brand-canvas px-2 py-0.5 text-[10px] font-semibold text-brand-indigo">
                  Default
                </span>
              )}
            </div>

            {(policyMutation.error || applyPolicyMutation.error) && (
              <ErrorAlert
                error={policyMutation.error || applyPolicyMutation.error}
                title="Retention Policy Error"
              />
            )}

            {policyNotice && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                {policyNotice}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-navy">
                Artifact & Dataset Retention (Days)
              </label>
              <input
                type="number"
                min={1}
                max={3650}
                value={policyForm.retention_days}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    retention_days: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-brand-navy">
              <input
                type="checkbox"
                checked={policyForm.auto_delete}
                onChange={(e) =>
                  setPolicyForm((p) => ({ ...p, auto_delete: e.target.checked }))
                }
                className="h-4 w-4 rounded border-brand-mist accent-brand-navy"
              />
              <span>Auto-purge expired datasets & artifacts</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-brand-navy">
              <input
                type="checkbox"
                checked={policyForm.anonymize_on_export}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    anonymize_on_export: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-brand-mist accent-brand-navy"
              />
              <span>Anonymize identifiers on export</span>
            </label>

            <div className="flex flex-col gap-2">
              <Button
                size="sm"
                className="w-full"
                disabled={policyMutation.isPending}
                onClick={handleSavePolicy}
              >
                <Save className="h-3.5 w-3.5" />
                <span>
                  {policyMutation.isPending
                    ? "Saving Policy..."
                    : "Save Retention Policy"}
                </span>
              </Button>

              <Button
                size="sm"
                variant="outline"
                className="w-full"
                disabled={applyPolicyMutation.isPending}
                onClick={handleApplyRetention}
              >
                <Play className="h-3.5 w-3.5" />
                <span>
                  {applyPolicyMutation.isPending
                    ? "Applying..."
                    : "Apply Retention Now"}
                </span>
              </Button>
            </div>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-brand-navy">
                Privacy Audit Logs (§16.5)
              </h2>
              <select
                value={auditActionFilter}
                onChange={(e) => {
                  setAuditActionFilter(e.target.value);
                  setAuditPage(1);
                }}
                className="h-7 rounded border border-brand-mist bg-white px-2 text-[11px] text-brand-navy"
              >
                <option value="">All Actions</option>
                <option value="VALIDATE_FEATURES">VALIDATE_FEATURES</option>
                <option value="ANONYMIZE_DATASET">ANONYMIZE_DATASET</option>
                <option value="UPDATE_RETENTION_POLICY">
                  UPDATE_RETENTION_POLICY
                </option>
                <option value="RETENTION_DELETE_DATASET">
                  RETENTION_DELETE_DATASET
                </option>
              </select>
            </div>

            {isAuditsLoading ? (
              <p className="text-xs text-brand-indigo">Loading audit events...</p>
            ) : audits.length === 0 ? (
              <p className="text-xs text-brand-indigo">
                No privacy audit events recorded yet. Validation and anonymization actions will appear here.
              </p>
            ) : (
              <div className="space-y-2">
                {audits.map((a) => (
                  <div
                    key={a.audit_id}
                    className="rounded-lg border border-brand-mist/50 bg-brand-canvas/40 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold text-brand-navy">
                      <span className="truncate">{a.action}</span>
                      <span className="font-mono text-[11px] text-emerald-700">
                        {a.status}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-brand-indigo">
                      {a.entity_type} #{a.entity_id} •{" "}
                      {a.created_at
                        ? new Date(a.created_at).toLocaleString()
                        : "—"}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-1 text-[11px] text-brand-indigo">
              <Button
                size="sm"
                variant="outline"
                disabled={auditPage <= 1}
                onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </Button>
              <span>Page {auditPage}</span>
              <Button
                size="sm"
                variant="outline"
                disabled={audits.length < 15}
                onClick={() => setAuditPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
