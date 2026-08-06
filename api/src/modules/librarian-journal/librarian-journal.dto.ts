import { z } from "zod";

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const AttendanceSlotSchema = z.object({
  day_of_week: z.number().int().min(0).max(6),
  start_time: z.string().regex(timePattern, "Invalid start time"),
  end_time: z.string().regex(timePattern, "Invalid end time"),
  label: z.string().max(255).optional().nullable(),
  assigned_user_id: z.string().uuid().optional().nullable(),
  assigned_user_ids: z.array(z.string().uuid()).min(1).optional(),
  sort_order: z.number().int().min(0).optional(),
});

const JournalFieldSchema = z
  .object({
    key: z
      .string()
      .min(1)
      .max(120)
      .regex(/^[a-zA-Z0-9_]+$/, "Field key must be alphanumeric with underscore"),
    label: z.string().min(1).max(255),
    field_type: z.enum(["CHECKBOX", "NUMBER", "BOOLEAN", "CHOICE"]),
    options: z.array(z.string().min(1).max(80)).max(20).optional(),
    required: z.boolean().optional(),
    sort_order: z.number().int().min(0).optional(),
  })
  .superRefine((field, ctx) => {
    if (field.field_type === "CHOICE") {
      if (!field.options || field.options.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Choices are required for CHOICE fields",
          path: ["options"],
        });
      }
    } else if (field.options && field.options.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Options are only allowed for CHOICE fields",
        path: ["options"],
      });
    }
  });

export const CreateAttendanceTemplateSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(5000).optional().nullable(),
  is_active: z.boolean().optional(),
  slots: z.array(AttendanceSlotSchema).min(1, "At least one slot is required"),
});

export const UpdateAttendanceTemplateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(5000).optional().nullable(),
  is_active: z.boolean().optional(),
  slots: z.array(AttendanceSlotSchema).min(1).optional(),
});

export const UpdateAttendanceAssignmentsSchema = z.object({
  assignments: z
    .array(
      z.object({
        slot_id: z.string().uuid(),
        assigned_user_id: z.string().uuid().optional().nullable(),
        assigned_user_ids: z.array(z.string().uuid()).optional().nullable(),
      }),
    )
    .min(1),
});

export const CreateJournalTemplateSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(5000).optional().nullable(),
  is_active: z.boolean().optional(),
  fields: z.array(JournalFieldSchema).min(1, "At least one field is required"),
});

export const UpdateJournalTemplateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(5000).optional().nullable(),
  is_active: z.boolean().optional(),
  fields: z.array(JournalFieldSchema).min(1).optional(),
});

export const CreateAttendanceLogSchema = z.object({
  template_id: z.string().uuid().optional(),
  slot_id: z.string().uuid(),
  service_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  user_id: z.string().uuid().optional(),
  user_ids: z.array(z.string().uuid()).min(1).optional(),
  arrival_time: z.string().datetime().optional().nullable(),
  opening_time: z.string().datetime().optional().nullable(),
  leave_time: z.string().datetime().optional().nullable(),
  notes: z.string().max(5000).optional().nullable(),
  service_events: z.string().max(5000).optional().nullable(),
});

export const UpdateAttendanceLogSchema = z.object({
  arrival_time: z.string().datetime().optional().nullable(),
  opening_time: z.string().datetime().optional().nullable(),
  leave_time: z.string().datetime().optional().nullable(),
  notes: z.string().max(5000).optional().nullable(),
  service_events: z.string().max(5000).optional().nullable(),
});

export const CreateJournalEntrySchema = z.object({
  service_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  user_id: z.string().uuid().optional(),
  user_ids: z.array(z.string().uuid()).min(1).optional(),
  serving_slot_id: z.string().uuid().optional(),
  shift_start: z.string().regex(timePattern).optional().nullable(),
  shift_end: z.string().regex(timePattern).optional().nullable(),
  notes: z.string().max(5000).optional().nullable(),
  field_values: z.record(z.string(), z.unknown()).optional(),
});

export const UpdateJournalEntrySchema = z.object({
  service_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  shift_start: z.string().regex(timePattern).optional().nullable(),
  shift_end: z.string().regex(timePattern).optional().nullable(),
  notes: z.string().max(5000).optional().nullable(),
  field_values: z.record(z.string(), z.unknown()).optional(),
});

export type CreateAttendanceTemplateInput = z.infer<typeof CreateAttendanceTemplateSchema>;
export type UpdateAttendanceTemplateInput = z.infer<typeof UpdateAttendanceTemplateSchema>;
export type UpdateAttendanceAssignmentsInput = z.infer<typeof UpdateAttendanceAssignmentsSchema>;
export type CreateJournalTemplateInput = z.infer<typeof CreateJournalTemplateSchema>;
export type UpdateJournalTemplateInput = z.infer<typeof UpdateJournalTemplateSchema>;
export type CreateAttendanceLogInput = z.infer<typeof CreateAttendanceLogSchema>;
export type UpdateAttendanceLogInput = z.infer<typeof UpdateAttendanceLogSchema>;
export type CreateJournalEntryInput = z.infer<typeof CreateJournalEntrySchema>;
export type UpdateJournalEntryInput = z.infer<typeof UpdateJournalEntrySchema>;
