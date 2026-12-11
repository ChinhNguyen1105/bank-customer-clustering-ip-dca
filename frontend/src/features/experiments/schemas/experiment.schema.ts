import { z } from "zod";

export const createExperimentSchema = z.object({
  name: z
    .string()
    .min(2, "Experiment name must be at least 2 characters")
    .max(255, "Experiment name is too long"),
  dataset_id: z.string().min(1, "Dataset ID is required"),
  preprocessing_run_id: z.string().optional(),
  n_clusters: z
    .number()
    .int("Cluster count K must be an integer")
    .min(2, "Cluster count K must be at least 2"),
  t: z.number().positive("Proximal parameter t must be strictly greater than 0"),
  tol: z.number().positive("Convergence tolerance tol must be strictly greater than 0"),
  max_iter: z
    .number()
    .int("Max iterations must be an integer")
    .min(1, "Max iterations must be >= 1")
    .max(10000, "Max iterations cannot exceed 10000"),
  n_init: z
    .number()
    .int("n_init must be an integer")
    .min(1, "n_init must be >= 1")
    .max(200, "n_init cannot exceed 200"),
  vns_init: z.boolean(),
  random_state: z.number().int("Random seed must be an integer"),
});

export type CreateExperimentFormValues = z.infer<typeof createExperimentSchema>;