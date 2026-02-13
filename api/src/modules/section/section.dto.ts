import { z } from "zod";

export const CreateSectionSchema = z.object({
  name: z.string().min(1, "Name is required").max(255).trim(),
  sheet_index: z.number().int().min(0).max(99).optional().nullable(),
  description: z.string().max(2000).optional().nullable(),
});

export const UpdateSectionSchema = CreateSectionSchema.partial();

export type CreateSectionInput = z.infer<typeof CreateSectionSchema>;
export type UpdateSectionInput = z.infer<typeof UpdateSectionSchema>;
