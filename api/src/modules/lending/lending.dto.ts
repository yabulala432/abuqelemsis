import { z } from "zod";

export const CreateBorrowerSchema = z.object({
  full_name: z.string().trim().min(2).max(255),
  phone: z.string().trim().max(50).optional().nullable(),
  email: z.string().trim().email().max(255).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  is_authorized: z.boolean().optional(),
  is_active: z.boolean().optional(),
  notes: z.string().max(5000).optional().nullable(),
});

export const UpdateBorrowerSchema = CreateBorrowerSchema.partial();

export const CreateBookLoanSchema = z.object({
  borrower_id: z.string().uuid(),
  book_copy_id: z.string().uuid(),
  issue_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  notes: z.string().max(5000).optional().nullable(),
});

export const ReturnBookLoanSchema = z.object({
  returned_at: z.string().datetime().optional().nullable(),
  notes: z.string().max(5000).optional().nullable(),
});

export const IncidentTypeSchema = z.enum(["DAMAGED", "RIPPED", "MISSING", "OTHER"]);

export const CreateBookIncidentSchema = z.object({
  book_copy_id: z.string().uuid(),
  incident_type: IncidentTypeSchema,
  incident_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  user_ids: z.array(z.string().uuid()).optional(),
  description: z.string().max(5000).optional().nullable(),
  action_taken: z.string().max(5000).optional().nullable(),
});

export const UpdateBookIncidentSchema = z.object({
  description: z.string().max(5000).optional().nullable(),
  action_taken: z.string().max(5000).optional().nullable(),
  resolved: z.boolean().optional(),
  resolved_at: z.string().datetime().optional().nullable(),
  resolved_notes: z.string().max(5000).optional().nullable(),
});

export type CreateBorrowerInput = z.infer<typeof CreateBorrowerSchema>;
export type UpdateBorrowerInput = z.infer<typeof UpdateBorrowerSchema>;
export type CreateBookLoanInput = z.infer<typeof CreateBookLoanSchema>;
export type ReturnBookLoanInput = z.infer<typeof ReturnBookLoanSchema>;
export type CreateBookIncidentInput = z.infer<typeof CreateBookIncidentSchema>;
export type UpdateBookIncidentInput = z.infer<typeof UpdateBookIncidentSchema>;
