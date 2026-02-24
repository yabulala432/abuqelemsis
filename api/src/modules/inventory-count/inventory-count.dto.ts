import { z } from "zod";

export const InventoryCountStatusSchema = z.enum([
  "DRAFT",
  "IN_PROGRESS",
  "COMPLETED",
]);

export const CreateInventoryCountSchema = z.object({
  section_id: z.string().uuid("Invalid section id"),
  count_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid count date"),
  notes: z.string().max(5000).optional().nullable(),
  status: InventoryCountStatusSchema.optional(),
  started_at: z.string().optional().nullable(),
});

export const UpdateInventoryCountSchema = z.object({
  section_id: z.string().uuid("Invalid section id").optional(),
  count_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid count date")
    .optional(),
  notes: z.string().max(5000).optional().nullable(),
  status: InventoryCountStatusSchema.optional(),
  started_at: z.string().optional().nullable(),
  ended_at: z.string().optional().nullable(),
});

export type CreateInventoryCountInput = z.infer<typeof CreateInventoryCountSchema>;
export type UpdateInventoryCountInput = z.infer<typeof UpdateInventoryCountSchema>;
