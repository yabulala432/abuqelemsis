import { z } from "zod";

const BookAcquisitionEntrySchema = z.object({
  donor_name: z.string().max(255).optional().nullable(),
  price: z.number().min(0).optional().nullable(),
  received_by: z.string().max(255).optional().nullable(),
  received_month: z.string().max(50).optional().nullable(),
  received_year: z.string().max(50).optional().nullable(),
});

export const CreateBookSchema = z.object({
  code: z.string().min(1, "Code is required").max(100).trim(),
  title: z.string().min(1, "Title is required").max(255).trim(),
  author: z.string().max(255).optional().nullable(),
  publisher: z.string().max(255).optional().nullable(),
  published_year: z.string().max(50).optional().nullable(),
  translator: z.string().max(255).optional().nullable(),
  donor_name: z.string().max(255).optional().nullable(),
  price: z.number().min(0).optional().nullable(),
  received_by: z.string().max(255).optional().nullable(),
  received_month: z.string().max(50).optional().nullable(),
  received_year: z.string().max(50).optional().nullable(),
  acquisition_entries: z.array(BookAcquisitionEntrySchema).optional().nullable(),
  design_illustration: z.string().max(255).optional().nullable(),
  age_range: z.string().max(50).optional().nullable(),
  section_id: z.string().uuid("Invalid section id"),
  content_ids: z.array(z.string().uuid()).optional(),
});

export const UpdateBookSchema = CreateBookSchema.partial();

export type CreateBookInput = z.infer<typeof CreateBookSchema>;
export type UpdateBookInput = z.infer<typeof UpdateBookSchema>;
