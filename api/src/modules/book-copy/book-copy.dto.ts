import { z } from "zod";

export const CopyStatusSchema = z.enum(["AVAILABLE", "LOST", "DAMAGED"]);

export const CreateBookCopySchema = z.object({
  copy_label: z.string().max(50).optional().nullable(),
  copy_number: z.number().int().min(0).optional().nullable(),
  published_year: z.string().max(50).optional().nullable(),
  status: CopyStatusSchema.optional(),
  book_id: z.string().uuid("Invalid book id"),
});

export const UpdateBookCopySchema = CreateBookCopySchema.partial();

export type CreateBookCopyInput = z.infer<typeof CreateBookCopySchema>;
export type UpdateBookCopyInput = z.infer<typeof UpdateBookCopySchema>;
