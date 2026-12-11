"use client";

import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { ArrowRight, CheckCircle, Play, PlayCircle } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { TaskProgressBar } from "@/components/common/TaskProgressBar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNumber } from "@/lib/utils";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import { useDatasetList } from "@/features/datasets/hooks/useDatasets";
import {
  useCancelExperiment,
  useCreateExperiment,
  useExperimentList,
  useExperimentProgressPolling,
} from "../hooks/useExperiments";
import {
  CreateExperimentFormValues,
  createExperimentSchema,
} from "../schemas/experiment.schema";
import { ExperimentResultsPanel } from "./ExperimentResultsPanel";

export function ExperimentsPage() {
  const {
    activeDatasetId,
    setActiveDatasetId,
    activePreprocessingRunId, setActivePreprocessingRunId,
    activeExperimentId, selectedOptimalK,
    setActiveExperimentId,
  } = useWorkspaceStore();

  const { data: datasetListRes } = useDatasetList({ page: 1, page_size: 50 });
  const datasets = datasetListRes?.data ?? [];

  const {
    data: experimentsRes,
    isLoading: isListLoading,
    error: listError,
    refetch: refetchExperiments,
  } = useExperimentList({
    page: 1,
    page_size: 20,
    dataset_id: activeDatasetId || undefined,
  });

  const experiments = experimentsRes?.data ?? [];

  const createMutation = useCreateExperiment();
  const cancelMutation = useCancelExperiment(activeExperimentId ?? "");
  const { data: progressData } = useExperimentProgressPolling(activeExperimentId);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CreateExperimentFormValues>({
    resolver: zodResolver(createExperimentSchema),
    defaultValues: {
      name: "IP-DCA Customer Segmentation K=4",
      dataset_id: activeDatasetId ?? "",
      preprocessing_run_id: activePreprocessingRunId ?? "",
      n_clusters: selectedOptimalK ?? 4,
      t: 10.0,
      tol: 0.000001,
      max_iter: 1000,
      n_init: 10,
      vns_init: true,
      random_state: 42,
    },
  });

  useEffect(() => {
    if (selectedOptimalK && selectedOptimalK >= 2) {
      setValue("n_clusters", selectedOptimalK);
    }
  }, [selectedOptimalK, setValue]);

  useEffect(() => {
    if (activeDatasetId) setValue("dataset_id", activeDatasetId);
  }, [activeDatasetId, setValue]);

  useEffect(() => {
    if (activePreprocessingRunId) {
      setValue("preprocessing_run_id", activePreprocessingRunId);
    }
  }, [activePreprocessingRunId, setActivePreprocessingRunId, setValue]);

  const onSubmit = async (values: CreateExperimentFormValues) => {
    setActiveDatasetId(values.dataset_id);
    const created = await createMutation.mutateAsync({
      name: values.name.trim(),
      dataset_id: values.dataset_id,
      preprocessing_run_id: values.preprocessing_run_id?.trim() || null,
      algorithm_code: "IP_DCA",
      n_clusters: values.n_clusters,
      random_state: values.random_state,
      parameters: {
        t: values.t,
        tol: values.tol,
        max_iter: values.max_iter,
        n_init: values.n_init,
        vns_init: values.vns_init,
      },
    });
    setActiveExperimentId(created.experiment_id);
  };

  const selectedExperiment = experiments.find(
    (e) => e.experiment_id === activeExperimentId
  );
  const currentStatus =
    progressData?.status ?? selectedExperiment?.status ?? "PENDING";
  const isCompleted = currentStatus === "COMPLETED";

  return (
    <div className="space-y-8">
      <PageHeader
        title="IP-DCA Clustering Experiments"
        description="Configure proximal DC hyperparameters, execute asynchronous clustering runs, and inspect optimization trajectories."
        badge="UC07–UC12, UC27–UC32"
        actions={
          isCompleted ? (
            <Link
              href="/evaluation"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-navy px-4 text-sm font-medium text-white shadow-sm hover:bg-brand-navy/90"
            >
              <span>Evaluate Quality</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Left: Hyperparameter Configuration Form (UC07 - UC09) */}
        <Card className="lg:col-span-1">
          <div className="mb-4 flex items-center gap-2">
            <PlayCircle className="h-5 w-5 text-brand-indigo" />
            <h2 className="text-base font-bold text-brand-navy">
              New IP-DCA Run (UC07–UC09)
            </h2>
          </div>

          {createMutation.error && (
            <div className="mb-4">
              <ErrorAlert error={createMutation.error} title="Failed to Start Experiment" />
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-navy">
                Experiment Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                {...register("name")}
                className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 text-xs text-brand-navy focus:border-brand-indigo focus:outline-none"
              />
              {errors.name && (
                <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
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
                <p className="mt-1 text-xs text-rose-600">{errors.dataset_id.message}</p>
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
                  className="text-[11px] font-medium text-brand-indigo hover:text-brand-navy underline"
                >
                  Clear
                </button>
              </div>
              <input
                type="text"
                placeholder="Leave empty to use raw/default dataset"
                {...register("preprocessing_run_id")}
                className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy placeholder:text-brand-indigo/60"
              />
            </div>

            {/* Core Hyperparameters */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-navy">
                  Clusters (K) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  {...register("n_clusters", { valueAsNumber: true })}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                />
                {errors.n_clusters && (
                  <p className="mt-1 text-[11px] text-rose-600">{errors.n_clusters.message}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-navy">
                  Penalty (t) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  {...register("t", { valueAsNumber: true })}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                />
                {errors.t && (
                  <p className="mt-1 text-[11px] text-rose-600">{errors.t.message}</p>
                )}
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
                {errors.tol && (
                  <p className="mt-1 text-[11px] text-rose-600">{errors.tol.message}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-navy">
                  Max Iterations
                </label>
                <input
                  type="number"
                  {...register("max_iter", { valueAsNumber: true })}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-navy">
                  Initializations (n_init)
                </label>
                <input
                  type="number"
                  {...register("n_init", { valueAsNumber: true })}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-navy">
                  Random Seed
                </label>
                <input
                  type="number"
                  {...register("random_state", { valueAsNumber: true })}
                  className="h-9 w-full rounded-lg border border-brand-mist bg-white px-3 font-mono text-xs text-brand-navy"
                />
              </div>

              <div className="col-span-2 rounded-lg border border-brand-mist/50 bg-brand-canvas/40 px-3 py-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-brand-navy">
                  <input
                    type="checkbox"
                    {...register("vns_init")}
                    className="h-4 w-4 rounded border-brand-mist text-brand-navy"
                  />
                  <span>Enable VNS Initialization after K-Means++ (UC09)</span>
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
                {createMutation.isPending ? "Submitting Job..." : "Execute IP-DCA Clustering"}
              </span>
            </Button>
          </form>
        </Card>

        {/* Right 2 Columns: Experiment History + Live Monitor + Results */}
        <div className="space-y-6 lg:col-span-2">
          {/* Active Experiment Progress & Results */}
          {activeExperimentId && (
            <Card className="space-y-6 border-brand-indigo/40">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-indigo">
                    Active Experiment Monitor
                  </span>
                  <h2 className="text-base font-bold text-brand-navy">
                    {selectedExperiment?.name ?? activeExperimentId}
                  </h2>
                </div>
                <span className="font-mono text-xs text-brand-indigo">
                  ID: {activeExperimentId}
                </span>
              </div>

              <TaskProgressBar
                status={currentStatus}
                progress={
                  progressData?.progress ??
                  (isCompleted ? 100 : null)
                }
                message={
                  progressData?.current_initialization && progressData?.max_initializations
                    ? `${progressData.message ?? "Running"} (Init ${progressData.current_initialization}/${progressData.max_initializations}${progressData.runtime_seconds ? ` • ${progressData.runtime_seconds}s` : ""})`
                    : progressData?.message || progressData?.error_message || undefined
                }
                onCancel={() => cancelMutation.mutate()}
                isCancelling={cancelMutation.isPending}
              />

              {cancelMutation.error && (
                <ErrorAlert error={cancelMutation.error} title="Cancellation Failed" />
              )}

              <ExperimentResultsPanel
                experimentId={activeExperimentId}
                isCompleted={isCompleted}
              />
            </Card>
          )}

          {/* Experiment Run History Table (UC31) */}
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-brand-navy">
                  Experiment History (UC31)
                </h2>
                <p className="text-xs text-brand-indigo">
                  Click any experiment to inspect centroids, multi-init trajectories, and logs.
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => refetchExperiments()}>
                Refresh
              </Button>
            </div>

            {listError && (
              <div className="mb-4">
                <ErrorAlert error={listError} title="Failed to Load Experiments" />
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-brand-mist/50">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                    <th className="px-4 py-2.5 font-semibold">Experiment</th>
                    <th className="px-4 py-2.5 font-semibold">Params (K / t / n_init)</th>
                    <th className="px-4 py-2.5 font-semibold">Runtime</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Select</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-mist/30 bg-white">
                  {isListLoading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-brand-indigo">
                        Loading experiments...
                      </td>
                    </tr>
                  ) : experiments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-brand-indigo">
                        No experiments recorded yet. Configure hyperparameters on the left and click Execute.
                      </td>
                    </tr>
                  ) : (
                    experiments.map((exp) => {
                      const isSelected = activeExperimentId === exp.experiment_id;
                      return (
                        <tr
                          key={exp.experiment_id}
                          onClick={() => setActiveExperimentId(exp.experiment_id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? "bg-brand-mist/20" : "hover:bg-brand-canvas/40"
                          }`}
                        >
                          <td className="px-4 py-3">
                            <p className="font-semibold text-brand-navy">{exp.name}</p>
                            <p className="font-mono text-[11px] text-brand-indigo">
                              {exp.experiment_id} • {exp.dataset_id}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-mono text-brand-navy/85">
                            K={String(exp.configuration?.n_clusters ?? exp.n_clusters ?? "—")} • t={String(exp.configuration?.t ?? exp.parameters?.t ?? "—")} • n_init={String(exp.configuration?.n_init ?? exp.parameters?.n_init ?? "—")}
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold text-brand-navy">
                            {exp.runtime_seconds !== undefined && exp.runtime_seconds !== null
                              ? `${formatNumber(exp.runtime_seconds, 2)} s`
                              : formatNumber(exp.best_objective, 4)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={exp.status} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              size="sm"
                              variant={isSelected ? "primary" : "outline"}
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveExperimentId(exp.experiment_id);
                              }}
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