export interface AlgorithmSummary {
  code: string;
  name: string;
  category?: string;
  description?: string;
}

export interface AlgorithmDocumentation {
  code: string;
  name: string;
  overview: string;
  key_properties?: string[];
  references?: string[];
}

export interface ObjectiveFunctionDoc {
  code: string;
  formula_text: string;
  dc_decomposition?: {
    g_component: string;
    h_component: string;
  };
  explanation: string;
}

export interface UpdateProcessStep {
  step: number;
  title: string;
  formula?: string;
  description: string;
}

export interface UpdateProcessDoc {
  code: string;
  steps: UpdateProcessStep[];
}

export interface AlgorithmParameterSpec {
  name: string;
  type: string;
  default_value: string | number | boolean | null;
  constraints?: string;
  description: string;
}