import { z } from "zod";

export const createElbowSearchSchema = z
  .object({
    name: z.string().max(255, "Name cannot exceed 255 characters").optional(),
    dataset_id: z.string().min(1, "Please select a target dataset"),
    preprocessing_run_id: z.string().optional(),
    k_min: z
      .number()
      .int("k_min must be an integer")
      .min(2, "Minimum cluster count k_min must be >= 2"),
    k_max: z
      .number()
      .int("k_max must be an integer")
      .min(4, "Maximum cluster count k_max must be >= 4")
      .max(50, "Maximum cluster count k_max cannot exceed 50"),
    step: z
      .number()
      .int("Step must be an integer")
      .min(1, "Step size must be >= 1"),
    t: z.number().positive("Penalty parameter t must be strictly > 0"),
    tol: z.number().min(0, "Convergence tolerance tol must be >= 0"),
    max_iter: z
      .number()
      .int("Max iterations must be an integer")
      .min(1, "Max iterations must be >= 1")
      .max(100000, "Max iterations cannot exceed 100000"),
    n_init: z
      .number()
      .int("n_init must be an integer")
      .min(1, "n_init must be >= 1")
      .max(100, "n_init cannot exceed 100"),
    sample_size: z
      .number()
      .int("Sample size must be an integer")
      .min(4, "Sample size must be >= 4"),
    vns_init: z.boolean(),
  })
  .refine((data) => data.k_max >= data.k_min + 2 * data.step, {
    message: "At least three K values are required to estimate an elbow",
    path: ["k_max"],
  })
  .refine((data) => (data.k_max - data.k_min) % data.step === 0, {
    message: "k_max must be reachable from k_min using step",
    path: ["step"],
  })
  .refine((data) => data.sample_size > data.k_max, {
    message: "sample_size must be strictly greater than k_max",
    path: ["sample_size"],
  });

export type CreateElbowSearchFormValues = z.infer<
  typeof createElbowSearchSchema
>;
