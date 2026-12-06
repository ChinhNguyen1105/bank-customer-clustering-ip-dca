"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  Archive,
  ArrowRight,
  BookOpen,
  Database,
  Play,
  Sliders,
  TrendingDown,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import { useDatasetList } from "@/features/datasets/hooks/useDatasets";
import { useExperimentList } from "@/features/experiments/hooks/useExperiments";
import { useElbowList } from "@/features/elbow/hooks/useElbow";

export default function DashboardOverviewPage() {
  const { activeDatasetId, activePreprocessingRunId, activeExperimentId } =
    useWorkspaceStore();

  const { data: datasetsRes } = useDatasetList({ page: 1, page_size: 5 });
  const { data: experimentsRes } = useExperimentList({ page: 1, page_size: 5 });
  const { data: elbowRes } = useElbowList({ page: 1, page_size: 5 });

  const totalDatasets = datasetsRes?.pagination?.total_items ?? datasetsRes?.data?.length ?? 0;
  const totalExperiments = experimentsRes?.pagination?.total_items ?? experimentsRes?.data?.length ?? 0;
  const totalElbow = elbowRes?.pagination?.total_items ?? elbowRes?.data?.length ?? 0;

  const pipelineSteps = [
    {
      step: "01",
      title: "Dataset Management",
      desc: "Upload customer datasets, inspect distributions, and validate schema integrity.",
      href: "/datasets",
      icon: Database,
      uc: "UC01–UC06",
    },
    {
      step: "02",
      title: "Preprocessing & Scaling",
      desc: "Configure missing value imputation, feature selection, and Min-Max / Z-Score normalization.",
      href: "/preprocessing",
      icon: Sliders,
      uc: "UC07–UC12",
    },
    {
      step: "03",
      title: "Optimal K & Elbow Search",
      desc: "Sweep candidate cluster counts K with IP-DCA to locate the optimal inflection point.",
      href: "/elbow",
      icon: TrendingDown,
      uc: "UC13–UC16",
    },
    {
      step: "04",
      title: "IP-DCA Experiments",
      desc: "Execute multi-start VNS + Proximal DCA clustering with live progress tracking.",
      href: "/experiments",
      icon: Play,
      uc: "UC27–UC35",
    },
    {
      step: "05",
      title: "Evaluation & Profiling",
      desc: "Compute Silhouette, Davies-Bouldin indices, centroid profiles, and cross-run benchmarks.",
      href: "/evaluation",
      icon: Activity,
      uc: "UC17–UC26",
    },
    {
      step: "06",
      title: "Artifacts & Documentation",
      desc: "Inspect mathematical DC formulation and export customer cluster assignments.",
      href: "/artifacts",
      icon: Archive,
      uc: "UC36–UC47",
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="IP-DCA Customer Segmentation Workbench"
        description="End-to-end analytical platform powered by Iterative Proximal Difference-of-Convex Algorithm (IP-DCA)."
        badge="Workspace Overview"
      />

      {/* Live Workspace Telemetry */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="space-y-1">
          <span className="text-xs font-medium text-brand-indigo">Registered Datasets</span>
          <p className="font-mono text-2xl font-bold text-brand-navy">{totalDatasets}</p>
          <p className="font-mono text-[11px] text-brand-indigo">
            Active: {activeDatasetId ?? "None"}
          </p>
        </Card>

        <Card className="space-y-1">
          <span className="text-xs font-medium text-brand-indigo">Preprocessing Context</span>
          <p className="font-mono text-2xl font-bold text-brand-navy">
            {activePreprocessingRunId ?? "Raw"}
          </p>
          <p className="text-[11px] text-brand-indigo">
            {activePreprocessingRunId ? "Transformed matrix active" : "Using raw dataset features"}
          </p>
        </Card>

        <Card className="space-y-1">
          <span className="text-xs font-medium text-brand-indigo">Elbow Searches</span>
          <p className="font-mono text-2xl font-bold text-brand-navy">{totalElbow}</p>
          <p className="text-[11px] text-brand-indigo">Candidate K sweep runs</p>
        </Card>

        <Card className="space-y-1">
          <span className="text-xs font-medium text-brand-indigo">IP-DCA Experiments</span>
          <p className="font-mono text-2xl font-bold text-brand-navy">{totalExperiments}</p>
          <p className="font-mono text-[11px] text-brand-indigo">
            Active: {activeExperimentId ?? "None"}
          </p>
        </Card>
      </div>

      {/* 6-Stage End-to-End Analytical Workflow */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-brand-navy">
            Analytical Workflow Pipeline
          </h2>
          <Link
            href="/algorithms"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-indigo hover:text-brand-navy"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>View IP-DCA Mathematical Formulation (UC36–UC43)</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {pipelineSteps.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.step} href={item.href} className="group block">
                <Card className="flex h-full flex-col justify-between transition-all group-hover:border-brand-indigo group-hover:shadow-md">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="rounded-md bg-brand-canvas px-2.5 py-1 font-mono text-xs font-bold text-brand-navy">
                        STEP {item.step}
                      </span>
                      <span className="font-mono text-[11px] text-brand-indigo">
                        {item.uc}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <Icon className="h-5 w-5 text-brand-indigo group-hover:text-brand-navy" />
                      <h3 className="text-sm font-bold text-brand-navy">
                        {item.title}
                      </h3>
                    </div>

                    <p className="text-xs leading-relaxed text-brand-navy/75">
                      {item.desc}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-brand-indigo group-hover:text-brand-navy">
                    <span>Open Module</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}