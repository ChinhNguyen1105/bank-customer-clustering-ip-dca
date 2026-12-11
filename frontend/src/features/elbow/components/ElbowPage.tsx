"use client";

import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle, Play, TrendingDown } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { TaskProgressBar } from "@/components/common/TaskProgressBar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import { useDatasetList } from "@/features/datasets/hooks/useDatasets";
import {
  useCancelElbowSearch,
  useCreateElbowSearch,
  useElbowList,
  useElbowProgressPolling,
} from "../hooks/useElbow";
import {
  CreateElbowSearchFormValues,
  createElbowSearchSchema,
} from "../schemas/elbow.schema";
import { ElbowResultsPanel } from "./ElbowResultsPanel";

export function ElbowPage() {
  const {
    activeDatasetId,
    setActiveDatasetId,
    activePreprocessingRunId,
    setActivePreprocessingRunId,
  } = useWorkspaceStore();

  const [activeElbowId, setActiveElbowId] = useState<string | null>(null);

  const { data: datasetListRes } = useDatasetList({ page: 1, page_size: 50 });
  const datasets = datasetListRes?.data ?? [];

  const {
    data: elbowListRes,
    isLoading: isListLoading,
    error: listError,
    refetch: refetchList,
  } = useElbowList({
    page: 1,
    page_size: 20,
    dataset_id: activeDatasetId || undefined,
  });

  const searches = elbowListRes?.data ?? [];

  const createMutation = useCreateElbowSearch();
  const cancelMutation = useCancelElbowSearch(activeElbowId ?? "");
  const { data: progressData } = useElbowProgressPolling(activeElbowId);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CreateElbowSearchFormValues>({
    resolver: zodResolver(createElbowSearchSchema),
    defaultValues: {
      name: "Elbow Optimal K Search (K=2..10)",
      dataset_id: activeDatasetId ?? "",
      preprocessing_run_id: activePreprocessingRunId ?? "",
      k_min: 2,
      k_max: 10,
      step: 1,
      t: 10.0,
      tol: 0.000001,
      max_iter: 1000,
      n_init: 3,
      sample_size: 5000,
      vns_init: true,
    },
  });

  useEffect(() => {
    if (activeDatasetId) setValue("dataset_id", activeDatasetId);
  }, [activeDatasetId, setValue]);

  useEffect(() => {
    setValue("preprocessing_run_id", activePreprocessingRunId ?? "");
  }, [activePreprocessingRunId, setValue]);

  useEffect(() => {
    if (!activeElbowId && searches.length > 0) {
      setActiveElbowId(searches[0].elbow_search_id);
    }
  }, [activeElbowId, searches]);

  const onSubmit = async (values: CreateElbowSearchFormValues) => {
    setActiveDatasetId(values.dataset_id);
    const created = await createMutation.mutateAsync({
      name: values.name?.trim() || undefined,
      dataset_id: values.dataset_id,
      preprocessing_run_id: values.preprocessing_run_id?.trim() || null,
      algorithm_code: "IP_DCA",
      configuration: {
        k_min: values.k_min,
        k_max: values.k_max,
        step: values.step,
        t: values.t,
        tol: values.tol,
        max_iter: values.max_iter,
        n_init: values.n_init,
        sample_size: values.sample_size,
        vns_init: values.vns_init,
      },
    });
    setActiveElbowId(created.elbow_search_id);
  };

  const selectedSearch = searches.find(
    (s) => s.elbow_search_id === activeElbowId
  );
  const currentStatus =
    progressData?.status ?? selectedSearch?.status ?? "PENDING";
  const isCompleted = currentStatus === "COMPLETED";

  return (
    <div className="space-y-8">
      <PageHeader
        title="Optimal K & Elbow Search"
        description="Sweep candidate cluster counts K using IP-DCA to identify the optimal segmentation elbow point."
        badge="UC13–UC16"
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Left: Elbow Search Configuration Form (UC13 - UC14) */}
        <Card className="lg:col-span-1">
          <div className="mb-4 flex items-center gap-2">
            <TrendingDown className="h-5 w-5 text-brand-indigo" />
            <h2 className="text-base font-bold text-brand-navy">
              Configure K Sweep (UC13–UC14)
            </h2>
          </div>

          {createMutation.error && (
            <div className="mb-4">
              <ErrorAlert
                error={createMutation.error}
                title="Failed to Start Elbow Search"
              />
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-navy">
                Search Name
              </label>
              <input
                type="text"
                {...register("name")}
                className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 text-xs text-brand-navy focus:border-brand-indigo focus:outline-none"
              />
              {errors.name && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-navy">
                Dataset <span className="text-rose-500">*</span>
              </label>
              <select
                {...register("dataset_id")}
                onChange={(e) => {
                  setValue("dataset_id", e.target.value);
                  setActiveDatasetId(e.target.value || null);
                  setActiveElbowId(null);
                }}
                className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 text-xs text-brand-navy"
              >
                <option value="">-- Select Dataset --</option>
                {datasets.map((ds) => (
                  <option key={ds.dataset_id} value={ds.dataset_id}>
                    {ds.name} ({ds.dataset_id})
                  </option>
                ))}
              </select>
              {errors.dataset_id && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.dataset_id.message}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-brand-navy">
                  Preprocessing Run ID (Optional)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setValue("preprocessing_run_id", "");
                    setActivePreprocessingRunId(null);
                  }}
                  className="text-[11px] font-medium text-brand-indigo underline hover:text-brand-navy"
                >
                  Clear
                </button>
              </div>
              <input
                type="text"
                placeholder="Leave empty to use default dataset"
                {...register("preprocessing_run_id")}
                className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy placeholder:text-brand-indigo/60"
              />
            </div>

            {/* Candidate K Range */}
            <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-brand-mist/50 bg-brand-canvas/50 p-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-brand-navy">
                  K Min
                </label>
                <input
                  type="number"
                  {...register("k_min", { valueAsNumber: true })}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
                />
                {errors.k_min && (
                  <p className="mt-1 text-[10px] text-rose-600">
                    {errors.k_min.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-brand-navy">
                  K Max
                </label>
                <input
                  type="number"
                  {...register("k_max", { valueAsNumber: true })}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
                />
                {errors.k_max && (
                  <p className="mt-1 text-[10px] text-rose-600">
                    {errors.k_max.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-brand-navy">
                  Step
                </label>
                <input
                  type="number"
                  {...register("step", { valueAsNumber: true })}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-2.5 font-mono text-xs text-brand-navy"
                />
              </div>
            </div>

            {/* IP-DCA Inner Parameters */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-navy">
                  Penalty (t)
                </label>
                <input
                  type="number"
                  step="any"
                  {...register("t", { valueAsNumber: true })}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-navy">
                  Tolerance (tol)
                </label>
                <input
                  type="number"
                  step="any"
                  {...register("tol", { valueAsNumber: true })}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-navy">
                  Max Iter
                </label>
                <input
                  type="number"
                  {...register("max_iter", { valueAsNumber: true })}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-navy">
                  n_init per K
                </label>
                <input
                  type="number"
                  {...register("n_init", { valueAsNumber: true })}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                />
              </div>

              <div className="col-span-2">
                <label className="mb-1 block text-xs font-semibold text-brand-navy">
                  Max Sample Size (Subsampling Cap)
                </label>
                <input
                  type="number"
                  {...register("sample_size", { valueAsNumber: true })}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                />
                {errors.sample_size && (
                  <p className="mt-1 text-[10px] text-rose-600">
                    {errors.sample_size.message}
                  </p>
                )}
              </div>

              <div className="col-span-2 rounded-lg border border-brand-mist/50 bg-brand-canvas/40 px-3 py-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-brand-navy">
                  <input
                    type="checkbox"
                    {...register("vns_init")}
                    className="h-4 w-4 rounded border-brand-mist text-brand-navy"
                  />
                  <span>Enable VNS Initialization</span>
                </label>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={createMutation.isPending}
            >
              <Play className="h-4 w-4" />
              <span>
                {createMutation.isPending
                  ? "Starting Sweep..."
                  : "Run Elbow Search"}
              </span>
            </Button>
          </form>
        </Card>

        {/* Right 2 Columns: Active Elbow Chart + Search History */}
        <div className="space-y-6 lg:col-span-2">
          {activeElbowId && (
            <Card className="space-y-6 border-brand-indigo/40">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-indigo">
                    Elbow Curve Analysis
                  </span>
                  <h2 className="text-base font-bold text-brand-navy">
                    {selectedSearch?.name || activeElbowId}
                  </h2>
                </div>
                <span className="font-mono text-xs text-brand-indigo">
                  ID: {activeElbowId}
                </span>
              </div>

              <TaskProgressBar
                status={currentStatus}
                progress={
                  progressData?.progress ?? (isCompleted ? 100 : null)
                }
                message={
                  progressData?.current_k
                    ? `Evaluating K = ${progressData.current_k}...`
                    : progressData?.message ||
                      progressData?.error_message ||
                      undefined
                }
                onCancel={() => cancelMutation.mutate()}
                isCancelling={cancelMutation.isPending}
              />

              {cancelMutation.error && (
                <ErrorAlert
                  error={cancelMutation.error}
                  title="Cancellation Failed"
                />
              )}

              <ElbowResultsPanel
                elbowSearchId={activeElbowId}
                isCompleted={isCompleted}
              />
            </Card>
          )}

          {/* Elbow Search History */}
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-brand-navy">
                  Elbow Search History
                </h2>
                <p className="text-xs text-brand-indigo">
                  Select a previous search run to inspect its Elbow curve and confirmed K.
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => refetchList()}>
                Refresh
              </Button>
            </div>

            {listError && (
              <div className="mb-4">
                <ErrorAlert
                  error={listError}
                  title="Failed to Load Elbow Searches"
                />
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-brand-mist/50">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                    <th className="px-4 py-2.5 font-semibold">Search Run</th>
                    <th className="px-4 py-2.5 font-semibold">K Range</th>
                    <th className="px-4 py-2.5 font-semibold">
                      Recommended / Selected
                    </th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Inspect
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-mist/30 bg-white">
                  {isListLoading ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-brand-indigo"
                      >
                        Loading elbow searches...
                      </td>
                    </tr>
                  ) : searches.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-brand-indigo"
                      >
                        No Elbow searches yet. Configure K Min / K Max on the left and click Run.
                      </td>
                    </tr>
                  ) : (
                    searches.map((item) => {
                      const isSelected =
                        activeElbowId === item.elbow_search_id;
                      const kMin =
                        item.configuration?.k_min ?? item.k_min ?? "—";
                      const kMax =
                        item.configuration?.k_max ?? item.k_max ?? "—";
                      const step =
                        item.configuration?.step ?? item.step ?? 1;

                      return (
                        <tr
                          key={item.elbow_search_id}
                          onClick={() =>
                            setActiveElbowId(item.elbow_search_id)
                          }
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? "bg-brand-mist/20"
                              : "hover:bg-brand-canvas/40"
                          }`}
                        >
                          <td className="px-4 py-3">
                            <p className="font-semibold text-brand-navy">
                              {item.name || item.elbow_search_id}
                            </p>
                            <p className="font-mono text-[11px] text-brand-indigo">
                              {item.elbow_search_id} • {item.dataset_id}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-mono text-brand-navy">
                            K = {kMin}..{kMax} (step {step})
                          </td>
                          <td className="px-4 py-3 font-mono text-brand-navy">
                            Rec:{" "}
                            <strong>{item.estimated_k ?? item.recommended_k ?? "—"}</strong>
                            {item.selected_k
                              ? ` • Sel: ${item.selected_k}`
                              : ""}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={item.status} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              size="sm"
                              variant={isSelected ? "primary" : "outline"}
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveElbowId(item.elbow_search_id);
                              }}
                            >
                              {isSelected ? (
                                <>
                                  <CheckCircle className="h-3.5 w-3.5" />
                                  <span>Active</span>
                                </>
                              ) : (
                                <span>View</span>
                              )}
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}