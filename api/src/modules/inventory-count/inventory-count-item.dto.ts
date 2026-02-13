import { z } from "zod";

export const UpdateInventoryCountItemSchema = z.object({
  actual_count: z.number().int().min(0).optional().nullable(),
  notes: z.string().max(5000).optional().nullable(),
});

export type UpdateInventoryCountItemInput = z.infer<typeof UpdateInventoryCountItemSchema>;
