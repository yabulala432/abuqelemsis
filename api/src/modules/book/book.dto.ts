import { z } from "zod";

export const CreateBookSchema = z.object({
  title: z.string().min(1, "Title is required").max(255).trim(),
  author: z.string().max(255).optional().nullable(),
  publisher: z.string().max(255).optional().nullable(),
  year: z.number().int().min(0).max(9999).optional().nullable(),
  language: z.string().max(100).optional().nullable(),
  isbn: z.string().max(100).optional().nullable(),
  accession_number: z.string().min(1, "Accession number is required").max(100).trim(),
  shelf_location: z.string().max(100).optional().nullable(),
  book_count: z.number().int().min(0).optional(),
  category_id: z.string().uuid().optional().nullable(),
  subject_id: z.string().uuid().optional().nullable(),
});

export const UpdateBookSchema = CreateBookSchema.partial();

export type CreateBookInput = z.infer<typeof CreateBookSchema>;
export type UpdateBookInput = z.infer<typeof UpdateBookSchema>;
