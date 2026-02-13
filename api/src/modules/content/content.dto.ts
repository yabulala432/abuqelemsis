import { z } from "zod";

export const CreateContentSchema = z.object({
  name: z.string().min(1, "Name is required").max(255).trim(),
  description: z.string().max(2000).optional().nullable(),
});

export const UpdateContentSchema = CreateContentSchema.partial();

export type CreateContentInput = z.infer<typeof CreateContentSchema>;
export type UpdateContentInput = z.infer<typeof UpdateContentSchema>;
