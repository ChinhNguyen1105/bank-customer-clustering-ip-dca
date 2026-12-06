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
      .min(3, "Maximum cluster count k_max must be >= 3")
      .max(50, "Maximum cluster count k_max cannot exceed 50"),
    step: z
      .number()
      .int("Step must be an integer")
      .min(1, "Step size must be >= 1"),
    t: z.number().positive("Proximal parameter t must be strictly > 0"),
    tol: z.number().positive("Convergence tolerance tol must be strictly > 0"),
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
  })
  .refine((data) => data.k_max > data.k_min, {
    message: "k_max must be strictly greater than k_min",
    path: ["k_max"],
  });

export type CreateElbowSearchFormValues = z.infer<typeof createElbowSearchSchema>;