import { z } from "zod";

export const CopyStatusSchema = z.enum(["AVAILABLE", "LOST", "DAMAGED"]);

export const CreateBookCopySchema = z.object({
  barcode: z.string().min(1, "Barcode is required").max(100).trim(),
  status: CopyStatusSchema.optional(),
  book_id: z.string().uuid("Invalid book id"),
});

export const UpdateBookCopySchema = CreateBookCopySchema.partial();

export type CreateBookCopyInput = z.infer<typeof CreateBookCopySchema>;
export type UpdateBookCopyInput = z.infer<typeof UpdateBookCopySchema>;
