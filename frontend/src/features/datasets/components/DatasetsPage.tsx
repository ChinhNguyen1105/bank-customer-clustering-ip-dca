"use client";

import React, { useState } from "react";
import {
  CheckCircle,
  Database,
  FileCheck2,
  Plus,
  Search,
  Settings2,
  Table2,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatBytes } from "@/lib/utils";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import { DatasetStatus } from "@/types/common.types";
import {
  useDatasetDetail,
  useDatasetList,
  useDeleteDataset,
} from "../hooks/useDatasets";
import { DatasetUploadModal } from "./DatasetUploadModal";
import { DatasetPreviewTab } from "./DatasetPreviewTab";
import { DatasetValidationTab } from "./DatasetValidationTab";
import { DatasetConfigTab } from "./DatasetConfigTab";

type ActiveTab = "preview" | "validate" | "configure";

export function DatasetsPage() {
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<DatasetStatus | "">("");
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("preview");

  const { activeDatasetId, setActiveDatasetId } = useWorkspaceStore();

  const {
    data: listResponse,
    isLoading: isListLoading,
    error: listError,
    refetch: refetchList,
  } = useDatasetList({
    page,
    page_size: 10,
    keyword: keyword || undefined,
    status: statusFilter || undefined,
  });

  const { data: selectedDataset, error: detailError } = useDatasetDetail(activeDatasetId);
  const deleteMutation = useDeleteDataset();

  const datasets = listResponse?.data ?? [];
  const pagination = listResponse?.pagination;

  const handleDelete = async (datasetId: string, name: string) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete dataset "${name}" (${datasetId})?\nDatasets currently referenced by active experiments cannot be deleted.`
    );
    if (!confirmed) return;

    await deleteMutation.mutateAsync(datasetId);
    if (activeDatasetId === datasetId) {
      setActiveDatasetId(null);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dataset Management"
        description="Upload banking customer CSV datasets, inspect tabular previews, run integrity validation, and configure labels."
        badge="UC01–UC06"
        actions={
          <Button onClick={() => setIsUploadOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>Upload CSV Dataset</span>
          </Button>
        }
      />

      {deleteMutation.error && (
        <ErrorAlert error={deleteMutation.error} title="Cannot Delete Dataset" />
      )}

      {/* Dataset Catalog Card */}
      <Card>
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-brand-indigo" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(1);
              }}
              placeholder="Search dataset by name..."
              className="h-9 w-full rounded-lg border border-brand-mist bg-white pl-9 pr-3 text-xs text-brand-navy placeholder:text-brand-indigo/60 focus:border-brand-indigo focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-brand-indigo">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as DatasetStatus | "");
                setPage(1);
              }}
              className="h-9 rounded-lg border border-brand-mist bg-white px-3 text-xs text-brand-navy focus:border-brand-indigo focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="READY">READY</option>
              <option value="UPLOADED">UPLOADED</option>
              <option value="VALIDATING">VALIDATING</option>
              <option value="INVALID">INVALID</option>
            </select>
          </div>
        </div>

        {listError && (
          <div className="mb-4">
            <ErrorAlert error={listError} title="Failed to Load Datasets" onRetry={() => refetchList()} />
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-brand-mist/50">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                <th className="px-4 py-3 font-semibold">Dataset</th>
                <th className="px-4 py-3 font-semibold">Rows × Cols</th>
                <th className="px-4 py-3 font-semibold">Size</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Created At</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-mist/30 bg-white">
              {isListLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-brand-indigo">
                    Loading datasets...
                  </td>
                </tr>
              ) : datasets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-brand-indigo">
                    No datasets found. Click <strong>Upload CSV Dataset</strong> to ingest your first file.
                  </td>
                </tr>
              ) : (
                datasets.map((ds) => {
                  const isSelected = activeDatasetId === ds.dataset_id;
                  return (
                    <tr
                      key={ds.dataset_id}
                      onClick={() => setActiveDatasetId(ds.dataset_id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? "bg-brand-mist/20" : "hover:bg-brand-canvas/50"
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Database
                            className={`h-4 w-4 shrink-0 ${
                              isSelected ? "text-brand-navy" : "text-brand-indigo"
                            }`}
                          />
                          <div>
                            <p className="font-semibold text-brand-navy">{ds.name}</p>
                            <p className="font-mono text-[11px] text-brand-indigo">{ds.dataset_id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-brand-navy">
                        {ds.row_count !== null ? ds.row_count.toLocaleString() : "—"} ×{" "}
                        {ds.column_count ?? "—"}
                      </td>
                      <td className="px-4 py-3 font-mono text-brand-navy/80">
                        {formatBytes(ds.file_size)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ds.status} />
                      </td>
                      <td className="px-4 py-3 text-brand-navy/70">
                        {new Date(ds.created_at).toLocaleString()}
                      </td>
                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-2">
                          <Button
                            size="sm"
                            variant={isSelected ? "primary" : "outline"}
                            onClick={() => setActiveDatasetId(ds.dataset_id)}
                          >
                            {isSelected ? (
                              <>
                                <CheckCircle className="h-3.5 w-3.5" />
                                <span>Active</span>
                              </>
                            ) : (
                              <span>Inspect</span>
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={deleteMutation.isPending}
                            onClick={() => handleDelete(ds.dataset_id, ds.name)}
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination && pagination.total_pages > 1 && (
          <div className="mt-4 flex items-center justify-between text-xs text-brand-indigo">
            <span>
              Total <strong className="text-brand-navy">{pagination.total_items}</strong> datasets
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="font-medium text-brand-navy">
                Page {pagination.page} of {pagination.total_pages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= pagination.total_pages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Active Dataset Inspector (UC02, UC03, UC04, UC05) */}
      {activeDatasetId && (
        <Card>
          {detailError ? (
            <ErrorAlert error={detailError} title="Failed to Load Dataset Details" />
          ) : selectedDataset ? (
            <div>
              <div className="mb-6 flex flex-col justify-between gap-4 border-b border-brand-mist/45 pb-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-bold text-brand-navy">{selectedDataset.name}</h2>
                    <StatusBadge status={selectedDataset.status} />
                  </div>
                  <p className="mt-1 text-xs text-brand-indigo">
                    ID: <span className="font-mono">{selectedDataset.dataset_id}</span> •{" "}
                    {selectedDataset.description || "No description provided"}
                  </p>
                </div>

                {/* Sub-navigation Tabs */}
                <div className="flex rounded-xl border border-brand-mist/60 bg-brand-canvas p-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab("preview")}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      activeTab === "preview"
                        ? "bg-brand-navy text-white shadow-xs"
                        : "text-brand-navy/75 hover:text-brand-navy"
                    }`}
                  >
                    <Table2 className="h-3.5 w-3.5" />
                    <span>Preview (UC03)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("validate")}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      activeTab === "validate"
                        ? "bg-brand-navy text-white shadow-xs"
                        : "text-brand-navy/75 hover:text-brand-navy"
                    }`}
                  >
                    <FileCheck2 className="h-3.5 w-3.5" />
                    <span>Validate (UC04)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("configure")}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      activeTab === "configure"
                        ? "bg-brand-navy text-white shadow-xs"
                        : "text-brand-navy/75 hover:text-brand-navy"
                    }`}
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                    <span>Configure (UC05)</span>
                  </button>
                </div>
              </div>

              {activeTab === "preview" && (
                <DatasetPreviewTab datasetId={selectedDataset.dataset_id} />
              )}
              {activeTab === "validate" && (
                <DatasetValidationTab dataset={selectedDataset} />
              )}
              {activeTab === "configure" && (
                <DatasetConfigTab dataset={selectedDataset} />
              )}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-brand-indigo">
              Loading selected dataset metadata...
            </div>
          )}
        </Card>
      )}

      {/* Upload Modal */}
      <DatasetUploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploaded={(ds) => {
          setActiveDatasetId(ds.dataset_id);
          setActiveTab("validate");
        }}
      />
    </div>
  );
}