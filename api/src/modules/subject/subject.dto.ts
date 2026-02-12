import { z } from "zod";

export const CreateSubjectSchema = z.object({
  code: z.string().min(1, "Code is required").max(50).trim(),
  name: z.string().min(1, "Name is required").max(255).trim(),
  description: z.string().max(2000).optional().nullable(),
});

export const UpdateSubjectSchema = CreateSubjectSchema.partial();

export type CreateSubjectInput = z.infer<typeof CreateSubjectSchema>;
export type UpdateSubjectInput = z.infer<typeof UpdateSubjectSchema>;
