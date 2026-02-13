import { z } from "zod";

export const InventoryCountStatusSchema = z.enum([
  "DRAFT",
  "IN_PROGRESS",
  "COMPLETED",
]);

export const CreateInventoryCountSchema = z.object({
  name: z.string().min(1, "Name is required").max(255).trim(),
  notes: z.string().max(5000).optional().nullable(),
  status: InventoryCountStatusSchema.optional(),
  started_at: z.string().optional().nullable(),
});

export const UpdateInventoryCountSchema = z.object({
  name: z.string().min(1).max(255).trim().optional(),
  notes: z.string().max(5000).optional().nullable(),
  status: InventoryCountStatusSchema.optional(),
  started_at: z.string().optional().nullable(),
  ended_at: z.string().optional().nullable(),
});

export type CreateInventoryCountInput = z.infer<typeof CreateInventoryCountSchema>;
export type UpdateInventoryCountInput = z.infer<typeof UpdateInventoryCountSchema>;
