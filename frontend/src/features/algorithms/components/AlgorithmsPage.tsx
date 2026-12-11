"use client";

import React, { useState } from "react";
import { BookOpen, Cpu, FunctionSquare, ListOrdered, Sliders } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import {
  useAlgorithmDocumentation,
  useAlgorithmList,
  useAlgorithmObjective,
  useAlgorithmParameters,
  useAlgorithmUpdateProcess,
} from "../hooks/useAlgorithmDocs";
import {
  AlgorithmDocumentation,
  AlgorithmParameterSpec,
  AlgorithmSummary,
  ObjectiveFunctionDoc,
  UpdateProcessDoc,
} from "../types/algorithm.types";

const FALLBACK_ALGORITHMS: AlgorithmSummary[] = [
  {
    algorithm_code: "IP_DCA",
    name: "Improved Proximal Difference-of-Convex Algorithm",
    category: "PARTITIONAL_CLUSTERING",
    description:
      "Proximal Difference-of-Convex optimization for penalized Minimum Sum-of-Squares Clustering with k-means++ and VNS initialization.",
  },
  {
    algorithm_code: "KMEANS",
    name: "K-Means",
    category: "PARTITIONAL_CLUSTERING",
    description:
      "Traditional centroid-based hard partitional clustering baseline with multi-start inertia selection.",
  },
  {
    algorithm_code: "FCM",
    name: "Fuzzy C-Means",
    category: "FUZZY_PARTITIONAL_CLUSTERING",
    description:
      "Soft fuzzy partitional clustering baseline with log-space membership updates and multi-start selection.",
  },
];

const FALLBACK_DOCS: Record<string, AlgorithmDocumentation> = {
  IP_DCA: {
    algorithm_code: "IP_DCA",
    algorithm_name: "Improved Proximal Difference-of-Convex Algorithm",
    description:
      "IP-DCA optimizes a soft column-simplex membership matrix U and cluster-center matrix V for the penalized Minimum Sum-of-Squares Clustering objective F1(U, V) = F(U, V) + t * p(U). It starts from a convexity-guaranteeing proximal bound rho, attempts up to 20 controlled 0.9x rho reductions, projects memberships onto the probability simplex and centers onto a Euclidean ball B(0, r), and retains the best penalized objective across n_init initializations.",
    key_properties: [
      "Monotonic descent of F1(U, V) with automatic fallback to rho_bound if an update increases F1.",
      "Concave membership penalty t * sum u_ik(1 - u_ik) drives soft simplex memberships toward 0/1 hard partitions.",
      "Multi-start k-means++ initialization refined by bounded Hamming-neighborhood VNS local search.",
    ],
    implementation_notes:
      "Synchronized with app/algorithms/model/dca.py. Reports both soft MSSC F(U, V) and arithmetic-mean hard MSSC.",
  },
};

const FALLBACK_OBJECTIVES: Record<string, ObjectiveFunctionDoc> = {
  IP_DCA: {
    algorithm_code: "IP_DCA",
    name: "Penalized MSSC objective",
    formula: "F1(U, V) = F(U, V) + t * p(U)",
    components: [
      {
        symbol: "F(U, V)",
        formula: "sum_k sum_i u_ik^2 * ||x_k - v_i||^2",
        meaning: "Soft minimum-sum-of-squares clustering objective.",
      },
      {
        symbol: "p(U)",
        formula: "sum_i sum_k u_ik * (1 - u_ik)",
        meaning: "Membership penalty; equals zero when U is a hard 0/1 assignment matrix.",
      },
      {
        symbol: "t",
        formula: "t > 0",
        meaning: "Penalty weight parameter (default 10.0).",
      },
      {
        symbol: "U",
        formula: "u_ik >= 0; sum_i u_ik = 1",
        meaning: "Membership matrix of shape (c, n) on the column simplex.",
      },
      {
        symbol: "V",
        formula: "||v_i||_2 <= r, r = ||X||_F",
        meaning: "Cluster-center matrix of shape (c, d).",
      },
    ],
  },
};

const FALLBACK_UPDATES: Record<string, UpdateProcessDoc> = {
  IP_DCA: {
    algorithm_code: "IP_DCA",
    steps: [
      "Validate finite 2D input matrix X, cluster count 2 <= c <= n, and positive algorithm parameters.",
      "Generate k-means++ initial centers and refine with VNS initialization when vns_init=True.",
      "Construct hard initial membership matrix U (0/1) by nearest-center assignment.",
      "Compute ball radius r = ||X||_F and safe proximal bound rho_bound, then attempt up to 20 controlled rho *= 0.9 reduction steps.",
      "Apply proximal DCA update to (U, V) and project onto the probability simplex and Euclidean ball B(0, r).",
      "Repeat across n_init starts and retain the run with the smallest penalized objective F1(U, V).",
    ],
    stopping_criteria: [
      "Frobenius norm sqrt(||U^{l+1} - U^l||_F^2 + ||V^{l+1} - V^l||_F^2) <= tol.",
      "Penalized objective F1(U, V) increases beyond floating-point rounding tolerance.",
      "Iteration count reaches max_iter.",
    ],
  },
};

const FALLBACK_PARAMS: Record<string, AlgorithmParameterSpec[]> = {
  IP_DCA: [
    {
      name: "n_clusters",
      type: "integer",
      default_value: null,
      constraints: "2 <= n_clusters <= n_samples",
      description: "Number of target customer clusters c.",
    },
    {
      name: "t",
      type: "number",
      default_value: 10.0,
      constraints: "t > 0",
      description: "Positive penalty weight for p(U) in F1(U, V) = F(U, V) + t * p(U).",
    },
    {
      name: "max_iter",
      type: "integer",
      default_value: 1000,
      constraints: "max_iter >= 1",
      description: "Maximum DCA iterations per initialization.",
    },
    {
      name: "tol",
      type: "number",
      default_value: 1e-6,
      constraints: "tol >= 0",
      description: "Convergence tolerance for the joint Frobenius norm of (U, V) updates.",
    },
    {
      name: "n_init",
      type: "integer",
      default_value: 10,
      constraints: "n_init >= 1",
      description: "Number of independent k-means++ / VNS initializations.",
    },
    {
      name: "vns_init",
      type: "boolean",
      default_value: true,
      constraints: "true | false",
      description: "Whether to refine k-means++ initial centers with Variable Neighborhood Search.",
    },
    {
      name: "random_state",
      type: "integer",
      default_value: 42,
      constraints: "integer seed",
      description: "Deterministic random seed for reproducible initialization.",
    },
  ],
};

function formatConstraints(p: AlgorithmParameterSpec): string {
  if (p.constraints) return p.constraints;
  const parts: string[] = [];
  if (p.required) parts.push("required");
  if (p.min_value !== undefined && p.min_value !== null) {
    parts.push(`${p.name} ${p.exclusive_minimum ? ">" : ">="} ${p.min_value}`);
  }
  if (p.max_value !== undefined && p.max_value !== null) {
    parts.push(`${p.name} <= ${p.max_value}`);
  }
  return parts.length > 0 ? parts.join(", ") : "—";
}

export function AlgorithmsPage() {
  const [selectedCode, setSelectedCode] = useState<string>("IP_DCA");

  const { data: algorithmList } = useAlgorithmList();
  const catalog =
    Array.isArray(algorithmList) && algorithmList.length > 0
      ? algorithmList
      : FALLBACK_ALGORITHMS;

  const { data: docData } = useAlgorithmDocumentation(selectedCode);
  const { data: objData } = useAlgorithmObjective(selectedCode);
  const { data: stepData } = useAlgorithmUpdateProcess(selectedCode);
  const { data: paramData } = useAlgorithmParameters(selectedCode);

  const doc = docData ?? FALLBACK_DOCS[selectedCode] ?? FALLBACK_DOCS.IP_DCA;
  const objective =
    objData ?? FALLBACK_OBJECTIVES[selectedCode] ?? FALLBACK_OBJECTIVES.IP_DCA;
  const updateDoc =
    stepData ?? FALLBACK_UPDATES[selectedCode] ?? FALLBACK_UPDATES.IP_DCA;
  const params =
    Array.isArray(paramData) && paramData.length > 0
      ? paramData
      : FALLBACK_PARAMS[selectedCode] ?? FALLBACK_PARAMS.IP_DCA;

  const overviewText = doc.description ?? doc.overview ?? "";
  const formulaText =
    objective.formula ?? objective.formula_text ?? doc.objective_function ?? "";

  return (
    <div className="space-y-8">
      <PageHeader
        title="Clustering Algorithms Reference"
        description="Mathematical formulations, objective functions, iterative update rules, and hyperparameter specifications synchronized with app/algorithms."
        badge="UC33–UC36"
      />

      {/* Algorithm Switcher */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2 text-brand-navy">
          <Cpu className="h-4 w-4 text-brand-indigo" />
          <span className="text-xs font-bold uppercase tracking-wider text-brand-indigo">
            Executable Backend Algorithms ({catalog.length})
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {catalog.map((algo) => {
            const code = algo.algorithm_code ?? algo.code ?? "IP_DCA";
            const active = code === selectedCode;
            return (
              <button
                key={code}
                type="button"
                onClick={() => setSelectedCode(code)}
                className={`rounded-xl border p-4 text-left transition-all ${
                  active
                    ? "border-brand-navy bg-brand-navy text-white shadow-sm"
                    : "border-brand-mist/60 bg-white text-brand-navy hover:border-brand-indigo hover:bg-brand-canvas/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold">{code}</span>
                  {algo.category && (
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                        active
                          ? "bg-white/15 text-white"
                          : "bg-brand-canvas text-brand-indigo"
                      }`}
                    >
                      {algo.category.replace(/_/g, " ")}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-sm font-bold">{algo.name}</p>
                {algo.description && (
                  <p
                    className={`mt-1 line-clamp-2 text-xs ${
                      active ? "text-white/80" : "text-brand-navy/70"
                    }`}
                  >
                    {algo.description}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </Card>

      {/* UC33: Overview */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2.5 text-brand-navy">
          <BookOpen className="h-5 w-5 text-brand-indigo" />
          <h2 className="text-base font-bold">
            1. Algorithm Overview — {doc.algorithm_name ?? doc.name ?? selectedCode} (UC33)
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-brand-navy/85">{overviewText}</p>

        {doc.key_properties && doc.key_properties.length > 0 && (
          <ul className="grid grid-cols-1 gap-2 pt-2 md:grid-cols-3">
            {doc.key_properties.map((prop, i) => (
              <li
                key={i}
                className="rounded-xl border border-brand-mist/50 bg-brand-canvas/60 p-3 text-xs font-medium text-brand-navy"
              >
                {prop}
              </li>
            ))}
          </ul>
        )}

        {doc.implementation_notes && (
          <p className="rounded-lg border border-brand-mist/45 bg-brand-canvas/35 px-3.5 py-2.5 text-xs text-brand-indigo">
            <strong className="text-brand-navy">Implementation Note:</strong>{" "}
            {doc.implementation_notes}
          </p>
        )}
      </Card>

      {/* UC34: Objective Function */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2.5 text-brand-navy">
          <FunctionSquare className="h-5 w-5 text-brand-indigo" />
          <h2 className="text-base font-bold">
            2. Objective Function — {objective.name ?? selectedCode} (UC34)
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-brand-navy/20 bg-brand-navy px-4 py-3.5 font-mono text-xs text-white">
          {formulaText}
        </div>

        {objective.components && objective.components.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-brand-mist/50">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                  <th className="px-4 py-2.5 font-semibold">Symbol</th>
                  <th className="px-4 py-2.5 font-semibold">Definition / Domain</th>
                  <th className="px-4 py-2.5 font-semibold">Mathematical Meaning</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-mist/30 bg-white">
                {objective.components.map((c) => (
                  <tr key={c.symbol}>
                    <td className="px-4 py-2.5 font-mono font-bold text-brand-navy">
                      {c.symbol}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-brand-indigo">
                      {c.formula}
                    </td>
                    <td className="px-4 py-2.5 text-brand-navy/80">{c.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {objective.additional_metrics && objective.additional_metrics.length > 0 && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {objective.additional_metrics.map((m) => (
              <div
                key={m.name}
                className="rounded-xl border border-brand-mist/50 bg-brand-canvas/40 p-3.5"
              >
                <p className="font-mono text-xs font-bold text-brand-navy">
                  {m.name}
                </p>
                <p className="mt-1 font-mono text-[11px] text-brand-indigo">
                  {m.formula}
                </p>
                <p className="mt-1.5 text-xs text-brand-navy/75">{m.meaning}</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* UC35: Iterative Update Process */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2.5 text-brand-navy">
          <ListOrdered className="h-5 w-5 text-brand-indigo" />
          <h2 className="text-base font-bold">
            3. Iterative Update Procedure & Stopping Criteria (UC35)
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(updateDoc.steps ?? []).map((item, idx) => {
            if (typeof item === "string") {
              return (
                <div
                  key={idx}
                  className="flex items-start gap-3 rounded-xl border border-brand-mist/60 bg-white p-4 shadow-minimal"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-navy text-xs font-bold text-white">
                    {idx + 1}
                  </span>
                  <p className="text-xs leading-relaxed text-brand-navy/85">
                    {item}
                  </p>
                </div>
              );
            }
            return (
              <div
                key={item.step}
                className="rounded-xl border border-brand-mist/60 bg-white p-4 shadow-minimal"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-navy text-xs font-bold text-white">
                    {item.step}
                  </span>
                  <h3 className="text-sm font-bold text-brand-navy">{item.title}</h3>
                </div>
                {item.formula && (
                  <div className="mt-2.5 overflow-x-auto rounded-lg bg-brand-canvas px-3 py-2 font-mono text-xs font-semibold text-brand-navy">
                    {item.formula}
                  </div>
                )}
                <p className="mt-2 text-xs leading-relaxed text-brand-navy/75">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>

        {updateDoc.stopping_criteria && updateDoc.stopping_criteria.length > 0 && (
          <div className="rounded-xl border border-brand-mist/50 bg-brand-canvas/45 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-navy">
              Stopping Criteria
            </p>
            <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-brand-navy/80">
              {updateDoc.stopping_criteria.map((crit, i) => (
                <li key={i}>{crit}</li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {/* UC36: Parameter Specifications */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2.5 text-brand-navy">
          <Sliders className="h-5 w-5 text-brand-indigo" />
          <h2 className="text-base font-bold">
            4. Hyperparameter Specifications — {selectedCode} (UC36)
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-brand-mist/50">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-brand-mist/50 bg-brand-canvas/70 text-brand-navy">
                <th className="px-4 py-3 font-semibold">Parameter</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Default</th>
                <th className="px-4 py-3 font-semibold">Domain Constraints</th>
                <th className="px-4 py-3 font-semibold">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-mist/30 bg-white">
              {params.map((p) => (
                <tr key={p.name}>
                  <td className="px-4 py-2.5 font-mono font-bold text-brand-navy">
                    {p.name}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-brand-indigo">
                    {p.type}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-brand-navy">
                    {p.default_value === null || p.default_value === undefined
                      ? "required"
                      : String(p.default_value)}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-emerald-700">
                    {formatConstraints(p)}
                  </td>
                  <td className="px-4 py-2.5 text-brand-navy/80">
                    {p.description}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
