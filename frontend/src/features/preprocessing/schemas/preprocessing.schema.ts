import { z } from "zod";

export const preprocessingConfigSchema = z.object({
  name: z
    .string()
    .min(2, "Configuration name must be at least 2 characters")
    .max(255, "Configuration name is too long"),
  selected_features: z
    .array(z.string())
    .min(1, "Select at least one feature for clustering"),
  excluded_features: z.array(z.string()),
  numeric_missing: z.enum(["mean", "median", "most_frequent", "drop"]),
  categorical_missing: z.enum(["most_frequent", "constant", "drop"]),
  outlier_method: z.enum(["NONE", "IQR", "Z_SCORE"]),
  outlier_threshold: z.number().positive("Threshold must be positive"),
  outlier_action: z.enum(["clip", "remove"]),
  encoding_method: z.enum(["ONE_HOT", "ORDINAL", "NONE"]),
  scaling_method: z.enum(["MIN_MAX", "STANDARD", "ROBUST", "NONE"]),
  range_min: z.number(),
  range_max: z.number(),
}).refine((data) => data.range_min < data.range_max, {
  message: "Min range must be strictly less than max range",
  path: ["range_max"],
});

export type PreprocessingConfigFormValues = z.infer<typeof preprocessingConfigSchema>;