"use client";

import React from "react";
import { BookOpen, Cpu, FunctionSquare, ListOrdered, Sliders } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import {
  useAlgorithmDocumentation,
  useAlgorithmObjective,
  useAlgorithmParameters,
  useAlgorithmUpdateProcess,
} from "../hooks/useAlgorithmDocs";

const FALLBACK_DOC = {
  code: "IP-DCA",
  name: "Improved Proximal Difference-of-Convex Algorithm (IP-DCA)",
  overview:
    "IP-DCA formulates Minimum Sum-of-Squares Clustering (MSSC) as a non-convex Difference-of-Convex (DC) optimization problem enhanced with a proximal regularization term t/2 ||U - U^k||_F^2. Unlike standard K-Means, IP-DCA guarantees monotonic descent of the objective function and avoids weak local minima when paired with Variable Neighborhood Search (VNS) or K-Means++ initialization.",
  key_properties: [
    "Guaranteed finite-step convergence to a critical point of the MSSC DC program.",
    "Proximal term t > 0 stabilizes centroid updates and handles degenerate clusters.",
    "Supports multi-start execution (n_init) and Variable Neighborhood Search (VNS).",
  ],
};

const FALLBACK_OBJECTIVE = {
  code: "IP-DCA",
  formula_text: "min_{U in R^{K x d}} f(U) = g(U) - h(U) = sum_{i=1}^N ||x_i||^2 - sum_{i=1}^N max_{k=1..K} (2 <x_i, u_k> - ||u_k||^2)",
  dc_decomposition: {
    g_component: "g(U) = sum_{i=1}^N ||x_i||^2 + (t / 2) ||U||_F^2 (Convex smooth term)",
    h_component: "h(U) = sum_{i=1}^N max_{k=1..K} (2 <x_i, u_k> - ||u_k||^2) + (t / 2) ||U||_F^2 (Piecewise-affine convex term)",
  },
  explanation:
    "Minimizing the MSSC objective is equivalent to maximizing the convex support function h(U) over cluster centroids U = {u_1, ..., u_K}.",
};

const FALLBACK_STEPS = [
  {
    step: 1,
    title: "Centroid Initialization (K-Means++ / VNS)",
    formula: "U^{(0)} = [u_1^{(0)}, ..., u_K^{(0)}] in R^{K x d}",
    description:
      "Generate initial cluster centroids using distance-weighted K-Means++ sampling or Variable Neighborhood Search perturbation.",
  },
  {
    step: 2,
    title: "Subgradient Computation of h(U^(k))",
    formula: "V^{(k)} in partial h(U^{(k)})",
    description:
      "Assign each customer sample x_i to its closest centroid k*(i) = argmax_k (2 <x_i, u_k^{(k)}> - ||u_k^{(k)}||^2) and accumulate cluster sums.",
  },
  {
    step: 3,
    title: "Proximal Centroid Update",
    formula: "u_k^{(k+1)} = (sum_{i in C_k} x_i + (t / 2) u_k^{(k)}) / (|C_k| + t / 2)",
    description:
      "Solve the strongly convex proximal subproblem to obtain closed-form damped centroid updates.",
  },
  {
    step: 4,
    title: "Stopping Criterion Verification",
    formula: "||U^{(k+1)} - U^{(k)}||_F / max(1, ||U^{(k)}||_F) <= tol",
    description:
      "Terminate iteration loop when relative centroid shift falls below tolerance tol or k reaches max_iter.",
  },
];

const FALLBACK_PARAMS = [
  {
    name: "n_clusters (K)",
    type: "integer",
    default_value: 3,
    constraints: "2 <= K < N_samples",
    description: "Number of target customer segments to partition.",
  },
  {
    name: "t",
    type: "float",
    default_value: 1.0,
    constraints: "t > 0",
    description: "Proximal regularization parameter controlling step damping and stability.",
  },
  {
    name: "tol",
    type: "float",
    default_value: 1e-4,
    constraints: "tol > 0",
    description: "Relative Frobenius norm tolerance for convergence stopping criterion.",
  },
  {
    name: "max_iter",
    type: "integer",
    default_value: 300,
    constraints: "max_iter >= 1",
    description: "Maximum number of DC iterations allowed per initialization run.",
  },
  {
    name: "n_init",
    type: "integer",
    default_value: 10,
    constraints: "n_init >= 1",
    description: "Number of independent initializations; lowest MSSC run is retained.",
  },
  {
    name: "init_method",
    type: "enum",
    default_value: "kmeans++",
    constraints: "'kmeans++' | 'vns'",
    description: "Centroid initialization strategy (K-Means++ or Variable Neighborhood Search).",
  },
  {
    name: "random_state",
    type: "integer | null",
    default_value: 42,
    constraints: "seed >= 0",
    description: "Deterministic random seed for reproducible initialization.",
  },
];

export function AlgorithmsPage() {
  const { data: docData } = useAlgorithmDocumentation("IP-DCA");
  const { data: objData } = useAlgorithmObjective("IP-DCA");
  const { data: stepData } = useAlgorithmUpdateProcess("IP-DCA");
  const { data: paramData } = useAlgorithmParameters("IP-DCA");

  const doc = docData ?? FALLBACK_DOC;
  const objective = objData ?? FALLBACK_OBJECTIVE;
  const steps = stepData?.steps?.length ? stepData.steps : FALLBACK_STEPS;
  const params = Array.isArray(paramData) && paramData.length > 0 ? paramData : FALLBACK_PARAMS;

  return (
    <div className="space-y-8">
      <PageHeader
        title="IP-DCA Algorithm Reference"
        description="Mathematical formulation, DC decomposition, proximal update iterations, and hyperparameter specifications."
        badge="UC33–UC36"
      />

      {/* UC33: Overview */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2.5 text-brand-navy">
          <BookOpen className="h-5 w-5 text-brand-indigo" />
          <h2 className="text-base font-bold">1. Algorithm Overview (UC33)</h2>
        </div>
        <p className="text-sm leading-relaxed text-brand-navy/85">{doc.overview}</p>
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
      </Card>

      {/* UC34: Objective Function */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2.5 text-brand-navy">
          <FunctionSquare className="h-5 w-5 text-brand-indigo" />
          <h2 className="text-base font-bold">2. Objective Function & DC Decomposition (UC34)</h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-brand-navy/20 bg-brand-navy px-4 py-3.5 font-mono text-xs text-white">
          {objective.formula_text}
        </div>

        {objective.dc_decomposition && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-brand-mist/50 bg-brand-canvas/40 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-indigo">
                Convex Component g(U)
              </p>
              <p className="mt-1 font-mono text-xs text-brand-navy">
                {objective.dc_decomposition.g_component}
              </p>
            </div>
            <div className="rounded-xl border border-brand-mist/50 bg-brand-canvas/40 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-indigo">
                Concave Subtraction Component h(U)
              </p>
              <p className="mt-1 font-mono text-xs text-brand-navy">
                {objective.dc_decomposition.h_component}
              </p>
            </div>
          </div>
        )}
        <p className="text-xs text-brand-navy/75">{objective.explanation}</p>
      </Card>

      {/* UC35: Iterative Update Process */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2.5 text-brand-navy">
          <ListOrdered className="h-5 w-5 text-brand-indigo" />
          <h2 className="text-base font-bold">3. Proximal DC Update Iterations (UC35)</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {steps.map((s) => (
            <div
              key={s.step}
              className="rounded-xl border border-brand-mist/60 bg-white p-4 shadow-minimal"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-navy text-xs font-bold text-white">
                  {s.step}
                </span>
                <h3 className="text-sm font-bold text-brand-navy">{s.title}</h3>
              </div>
              {s.formula && (
                <div className="mt-2.5 overflow-x-auto rounded-lg bg-brand-canvas px-3 py-2 font-mono text-xs font-semibold text-brand-navy">
                  {s.formula}
                </div>
              )}
              <p className="mt-2 text-xs leading-relaxed text-brand-navy/75">{s.description}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* UC36: Parameter Specifications */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2.5 text-brand-navy">
          <Sliders className="h-5 w-5 text-brand-indigo" />
          <h2 className="text-base font-bold">4. Hyperparameter Specifications (UC36)</h2>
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
                  <td className="px-4 py-2.5 font-mono font-bold text-brand-navy">{p.name}</td>
                  <td className="px-4 py-2.5 font-mono text-brand-indigo">{p.type}</td>
                  <td className="px-4 py-2.5 font-mono text-brand-navy">
                    {p.default_value === null ? "null" : String(p.default_value)}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-emerald-700">
                    {p.constraints ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 text-brand-navy/80">{p.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}