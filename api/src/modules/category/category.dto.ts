import { z } from "zod";

export const CreateCategorySchema = z.object({
  code: z.string().min(1, "Code is required").max(50).trim(),
  name: z.string().min(1, "Name is required").max(255).trim(),
  description: z.string().max(2000).optional().nullable(),
});

export const UpdateCategorySchema = CreateCategorySchema.partial();

export type CreateCategoryInput = z.infer<typeof CreateCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof UpdateCategorySchema>;
