import { Op } from "sequelize";
import sequelize from "../../shared/sequelize";
import { AuthPayload } from "../../middlewares/auth.middleware";
import { User } from "../user/user.model";
import { LibrarianAttendanceTemplate } from "./attendance-template.model";
import { LibrarianAttendanceSlot } from "./attendance-slot.model";
import { LibrarianAttendanceLog } from "./attendance-log.model";
import { LibrarianJournalTemplate } from "./journal-template.model";
import { LibrarianJournalField } from "./journal-field.model";
import { LibrarianJournalEntry } from "./journal-entry.model";
import {
  FIXED_ATTENDANCE_SLOTS,
  FIXED_ATTENDANCE_TEMPLATE_DESCRIPTION,
  FIXED_ATTENDANCE_TEMPLATE_NAME,
} from "./fixed-attendance.config";
import {
  FIXED_JOURNAL_FIELDS,
  FIXED_JOURNAL_TEMPLATE_DESCRIPTION,
  FIXED_JOURNAL_TEMPLATE_NAME,
  type FixedJournalFieldDefinition,
} from "./fixed-journal.config";

const parseDate = (value?: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const parseDayOfWeek = (dateString: string) => {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  return date.getUTCDay();
};

const isAdminLike = (role?: string) =>
  role === "SUPER_ADMIN" || role === "ADMIN";

type JournalFieldShape = Pick<
  LibrarianJournalField,
  "key" | "label" | "field_type" | "options" | "required" | "sort_order"
>;

const sanitizeFieldValues = (
  fields: JournalFieldShape[],
  rawValues?: Record<string, unknown>,
) => {
  const values = rawValues || {};
  const normalized: Record<string, unknown> = {};

  fields.forEach((field) => {
    const value = values[field.key];

    if ((value === undefined || value === null) && field.required) {
      throw new Error(`Field '${field.label}' is required`);
    }

    if (value === undefined || value === null) {
      return;
    }

    if (field.field_type === "NUMBER") {
      const numberValue = Number(value);
      if (!Number.isFinite(numberValue) || numberValue < 0) {
        throw new Error(`Field '${field.label}' must be a non-negative number`);
      }
      normalized[field.key] = numberValue;
      return;
    }

    if (field.field_type === "CHOICE") {
      const options = Array.isArray(field.options) ? field.options : [];
      if (!options.length) {
        throw new Error(`Field '${field.label}' must define choices`);
      }
      if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new Error(`Field '${field.label}' must be an object of counts`);
      }

      const valueObject = value as Record<string, unknown>;
      const allowed = new Set(options);
      Object.keys(valueObject).forEach((key) => {
        if (!allowed.has(key)) {
          throw new Error(`Field '${field.label}' has invalid choice '${key}'`);
        }
      });

      const choiceValues: Record<string, number> = {};
      let total = 0;
      options.forEach((option) => {
        const rawCount = valueObject[option] ?? 0;
        const count = Number(rawCount);
        if (!Number.isFinite(count) || count < 0) {
          throw new Error(
            `Field '${field.label}' must have non-negative counts`,
          );
        }
        const normalizedCount = Math.floor(count);
        choiceValues[option] = normalizedCount;
        total += normalizedCount;
      });

      if (field.required && total === 0) {
        throw new Error(`Field '${field.label}' must have at least one count`);
      }

      normalized[field.key] = choiceValues;
      return;
    }

    if (typeof value !== "boolean") {
      throw new Error(`Field '${field.label}' must be boolean`);
    }
    normalized[field.key] = value;
  });

  return normalized;
};

const attendanceTemplateInclude: any = [
  {
    association: "slots",
    attributes: [
      "id",
      "day_of_week",
      "start_time",
      "end_time",
      "label",
      "assigned_user_id",
      "assigned_user_ids",
      "sort_order",
    ],
    include: [
      {
        association: "assigned_user",
        attributes: ["id", "full_name", "email", "role"],
      },
    ],
    separate: true,
    order: [
      ["day_of_week", "ASC"],
      ["sort_order", "ASC"],
      ["start_time", "ASC"],
    ],
  },
];

const journalTemplateInclude: any = [
  {
    association: "fields",
    attributes: [
      "id",
      "key",
      "label",
      "field_type",
      "options",
      "required",
      "sort_order",
    ],
    separate: true,
    order: [
      ["sort_order", "ASC"],
      ["created_at", "ASC"],
    ],
  },
];

const dayLabels = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const userMetricKeywords = [
  "user",
  "users",
  "student",
  "students",
  "reader",
  "readers",
  "visitor",
  "visitors",
  "borrower",
  "borrowers",
  "member",
  "members",
  "children",
  "child",
  "customer",
  "customers",
  "ተጠቃሚ",
  "ተጠቃሚዎች",
  "ተማሪ",
  "ተማሪዎች",
  "አንባቢ",
  "አንባቢዎች",
  "ጎብኚ",
  "ጎብኚዎች",
];

const toNonNegativeCount = (value: unknown) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return 0;
  return Math.floor(numeric);
};

const parseHourFromTime = (value?: string | null) => {
  if (!value) return null;
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  if (!Number.isFinite(hour) || hour < 0 || hour > 23) return null;
  return hour;
};

const getJournalAnalyticsSessionKey = (entry: any) => {
  const templateId = entry.template_id || "";
  const serviceDate = entry.service_date || "";
  const shiftStart = entry.shift_start || "";
  const shiftEnd = entry.shift_end || "";
  return [templateId, serviceDate, shiftStart, shiftEnd].join("|");
};

const getSharedUserIdsFromFieldValues = (rawFieldValues: unknown) => {
  if (
    !rawFieldValues ||
    typeof rawFieldValues !== "object" ||
    Array.isArray(rawFieldValues)
  ) {
    return [] as string[];
  }
  const shared = (rawFieldValues as Record<string, unknown>)._shared_user_ids;
  if (!Array.isArray(shared)) return [] as string[];
  return [...new Set(shared.map((id) => String(id)).filter(Boolean))];
};

const fieldLooksLikeUserMetric = (field: JournalFieldShape) => {
  const haystack = `${field.key} ${field.label}`.toLowerCase();
  return userMetricKeywords.some((keyword) =>
    haystack.includes(keyword.toLowerCase()),
  );
};

const inferEntryUserCount = (
  fields: JournalFieldShape[],
  rawFieldValues?: Record<string, unknown> | null,
) => {
  const values = rawFieldValues || {};

  let keywordMatchedTotal = 0;
  let fallbackTotal = 0;
  let keywordMatchedFields = 0;
  const fieldTotals: number[] = [];
  let hasChoiceMetric = false;
  let hasNumberMetric = false;

  fields.forEach((field) => {
    const rawValue = values[field.key];
    if (rawValue === undefined || rawValue === null) return;

    let count = 0;
    if (field.field_type === "NUMBER") {
      hasNumberMetric = true;
      count = toNonNegativeCount(rawValue);
    } else if (
      field.field_type === "CHOICE" &&
      typeof rawValue === "object" &&
      !Array.isArray(rawValue)
    ) {
      hasChoiceMetric = true;
      const optionCounts = rawValue as Record<string, unknown>;
      Object.values(optionCounts).forEach((optionCount) => {
        count += toNonNegativeCount(optionCount);
      });
    } else {
      return;
    }

    fieldTotals.push(count);
    fallbackTotal += count;
    if (fieldLooksLikeUserMetric(field)) {
      keywordMatchedTotal += count;
      keywordMatchedFields += 1;
    }
  });

  if (keywordMatchedFields > 0) {
    return {
      count: keywordMatchedTotal,
      strategy: "keyword_match" as const,
      matched_fields: keywordMatchedFields,
    };
  }

  if (fallbackTotal > 0) {
    const inferredFallback =
      hasChoiceMetric && !hasNumberMetric && fieldTotals.length > 1
        ? Math.max(...fieldTotals)
        : fallbackTotal;

    return {
      count: inferredFallback,
      strategy: "numeric_fallback" as const,
      matched_fields: 0,
    };
  }

  return {
    count: 0,
    strategy: "none" as const,
    matched_fields: 0,
  };
};

const toJournalFieldShape = (
  field: Pick<
    FixedJournalFieldDefinition,
    "key" | "label" | "field_type" | "options" | "required" | "sort_order"
  >,
): JournalFieldShape => ({
  key: field.key,
  label: field.label,
  field_type: field.field_type,
  options: field.options ?? null,
  required: field.required,
  sort_order: field.sort_order,
});

const fixedJournalFields: JournalFieldShape[] = FIXED_JOURNAL_FIELDS.map(
  toJournalFieldShape,
).sort((a, b) => a.sort_order - b.sort_order);

const getAttendanceSlotKey = (slot: {
  day_of_week: number;
  start_time: string;
  end_time: string;
}) => `${slot.day_of_week}-${slot.start_time}-${slot.end_time}`;

const fixedAttendanceSlotKeySet = new Set(
  FIXED_ATTENDANCE_SLOTS.map(getAttendanceSlotKey),
);

export class LibrarianJournalService {
  private async ensureFixedAttendanceTemplate(transaction?: any) {
    const existing = await LibrarianAttendanceTemplate.findOne({
      where: { name: FIXED_ATTENDANCE_TEMPLATE_NAME },
      order: [["created_at", "ASC"]],
      ...(transaction ? { transaction } : {}),
    });

    if (existing) {
      if (!existing.is_active) {
        if (transaction) {
          await existing.update({ is_active: true }, { transaction });
        } else {
          await existing.update({ is_active: true });
        }
      }
      return existing;
    }

    const payload = {
      name: FIXED_ATTENDANCE_TEMPLATE_NAME,
      description: FIXED_ATTENDANCE_TEMPLATE_DESCRIPTION,
      is_active: true,
    };

    if (transaction) {
      return LibrarianAttendanceTemplate.create(payload, { transaction });
    }

    return LibrarianAttendanceTemplate.create(payload);
  }

  private async ensureFixedAttendanceTemplateAndSlots(transaction?: any) {
    const template = await this.ensureFixedAttendanceTemplate(transaction);

    const existingSlots = await LibrarianAttendanceSlot.findAll({
      where: { template_id: template.id },
      order: [["created_at", "ASC"]],
      ...(transaction ? { transaction } : {}),
    });

    const slotByKey = new Map<string, LibrarianAttendanceSlot>();
    existingSlots.forEach((slot) => {
      const key = getAttendanceSlotKey(slot);
      if (!fixedAttendanceSlotKeySet.has(key)) return;
      if (!slotByKey.has(key)) {
        slotByKey.set(key, slot);
      }
    });

    const missing = FIXED_ATTENDANCE_SLOTS.filter(
      (slot) => !slotByKey.has(getAttendanceSlotKey(slot)),
    );
    if (missing.length) {
      const created = await LibrarianAttendanceSlot.bulkCreate(
        missing.map((slot) => ({
          template_id: template.id,
          day_of_week: slot.day_of_week,
          start_time: slot.start_time,
          end_time: slot.end_time,
          sort_order: slot.sort_order,
          label: null,
        })),
        {
          ...(transaction ? { transaction } : {}),
          returning: true,
        },
      );

      created.forEach((slot) => {
        const key = getAttendanceSlotKey(slot);
        if (!slotByKey.has(key)) {
          slotByKey.set(key, slot);
        }
      });
    }

    for (const fixedSlot of FIXED_ATTENDANCE_SLOTS) {
      const key = getAttendanceSlotKey(fixedSlot);
      const slot = slotByKey.get(key);
      if (!slot) continue;
      if (slot.sort_order !== fixedSlot.sort_order) {
        if (transaction) {
          await slot.update(
            { sort_order: fixedSlot.sort_order },
            { transaction },
          );
        } else {
          await slot.update({ sort_order: fixedSlot.sort_order });
        }
      }
    }

    const slotsWithUsers = await LibrarianAttendanceSlot.findAll({
      where: { template_id: template.id },
      include: [
        {
          association: "assigned_user",
          attributes: ["id", "full_name", "email", "role"],
        },
        {
          association: "template",
          attributes: ["id", "name", "description", "is_active"],
        },
      ],
      order: [
        ["created_at", "ASC"],
        ["id", "ASC"],
      ],
      ...(transaction ? { transaction } : {}),
    });

    const dedupedByKey = new Map<string, any>();
    slotsWithUsers.forEach((slot: any) => {
      const key = getAttendanceSlotKey(slot);
      if (!fixedAttendanceSlotKeySet.has(key)) return;
      if (!dedupedByKey.has(key)) {
        dedupedByKey.set(key, slot);
      }
    });

    const orderedSlots = FIXED_ATTENDANCE_SLOTS.map((slot) =>
      dedupedByKey.get(getAttendanceSlotKey(slot)),
    ).filter(Boolean);

    return { template, slots: orderedSlots };
  }

  private async ensureFixedJournalTemplate(transaction?: any) {
    const existing = await LibrarianJournalTemplate.findOne({
      where: { name: FIXED_JOURNAL_TEMPLATE_NAME },
      order: [["created_at", "ASC"]],
      ...(transaction ? { transaction } : {}),
    });

    if (existing) return existing;

    const payload = {
      name: FIXED_JOURNAL_TEMPLATE_NAME,
      description: FIXED_JOURNAL_TEMPLATE_DESCRIPTION,
      is_active: true,
    };

    if (transaction) {
      return LibrarianJournalTemplate.create(payload, { transaction });
    }

    return LibrarianJournalTemplate.create(payload);
  }

  private getEntryAnalyticsFields(entry: any): JournalFieldShape[] {
    const templateFields = (
      (entry.template?.fields || []) as JournalFieldShape[]
    ).sort((a, b) => a.sort_order - b.sort_order);

    if (templateFields.length) return templateFields;
    return fixedJournalFields;
  }

  async getFixedJournalDefinition() {
    const template = await this.ensureFixedJournalTemplate();

    return {
      template: {
        id: template.id,
        name: template.name,
        description: template.description,
        is_active: template.is_active,
        is_system: true,
      },
      fields: FIXED_JOURNAL_FIELDS.map((field) => ({
        id: `fixed-${field.key}`,
        template_id: template.id,
        key: field.key,
        label: field.label,
        field_type: field.field_type,
        options: field.options ?? null,
        required: field.required,
        sort_order: field.sort_order,
      })),
    };
  }

  async listAttendanceTemplates() {
    await this.ensureFixedAttendanceTemplateAndSlots();

    return LibrarianAttendanceTemplate.findAll({
      include: attendanceTemplateInclude,
      order: [
        ["is_active", "DESC"],
        ["created_at", "DESC"],
      ],
    });
  }

  async createAttendanceTemplate(payload: any) {
    return sequelize.transaction(async (transaction) => {
      const isActive = payload.is_active ?? true;
      if (isActive) {
        await LibrarianAttendanceTemplate.update(
          { is_active: false },
          { where: {}, transaction },
        );
      }
      const template = await LibrarianAttendanceTemplate.create(
        {
          name: payload.name,
          description: payload.description ?? null,
          is_active: isActive,
        },
        { transaction },
      );

      await LibrarianAttendanceSlot.bulkCreate(
        payload.slots.map((slot: any, index: number) => ({
          template_id: template.id,
          day_of_week: slot.day_of_week,
          start_time: slot.start_time,
          end_time: slot.end_time,
          label: slot.label ?? null,
          assigned_user_id:
            slot.assigned_user_id ?? slot.assigned_user_ids?.[0] ?? null,
          assigned_user_ids: slot.assigned_user_ids ?? null,
          sort_order: slot.sort_order ?? index,
        })),
        { transaction },
      );

      return LibrarianAttendanceTemplate.findByPk(template.id, {
        include: attendanceTemplateInclude,
        transaction,
      });
    });
  }

  async updateAttendanceTemplate(id: string, payload: any) {
    return sequelize.transaction(async (transaction) => {
      const template = await LibrarianAttendanceTemplate.findByPk(id, {
        transaction,
      });
      if (!template) return null;

      if (payload.is_active === true) {
        await LibrarianAttendanceTemplate.update(
          { is_active: false },
          { where: { id: { [Op.ne]: id } }, transaction },
        );
      }

      await template.update(
        {
          ...(payload.name !== undefined ? { name: payload.name } : {}),
          ...(payload.description !== undefined
            ? { description: payload.description ?? null }
            : {}),
          ...(payload.is_active !== undefined
            ? { is_active: payload.is_active }
            : {}),
        },
        { transaction },
      );

      if (payload.slots) {
        const existingSlots = await LibrarianAttendanceSlot.findAll({
          where: { template_id: id },
          transaction,
        });

        const slotsToKeep = new Set<string>();
        const payloadSlots = payload.slots as any[];

        for (let i = 0; i < payloadSlots.length; i++) {
          const slotData = payloadSlots[i];
          // Try to find matching existing slot to preserve ID and relationships
          const existing = existingSlots.find((s) => {
            if (slotData.id && s.id === slotData.id) return true;
            return (
              s.day_of_week === slotData.day_of_week &&
              s.start_time === slotData.start_time &&
              s.end_time === slotData.end_time
            );
          });

          const normalizedIds = Array.isArray(slotData.assigned_user_ids)
            ? [...new Set(slotData.assigned_user_ids.filter(Boolean))]
            : slotData.assigned_user_id
              ? [slotData.assigned_user_id]
              : [];

          if (existing) {
            await existing.update(
              {
                label: slotData.label ?? null,
                assigned_user_id: normalizedIds[0] ?? null,
                assigned_user_ids: normalizedIds.length ? normalizedIds : null,
                sort_order: slotData.sort_order ?? i,
              },
              { transaction },
            );
            slotsToKeep.add(existing.id);
          } else {
            const created = await LibrarianAttendanceSlot.create(
              {
                template_id: id,
                day_of_week: slotData.day_of_week,
                start_time: slotData.start_time,
                end_time: slotData.end_time,
                label: slotData.label ?? null,
                assigned_user_id: normalizedIds[0] ?? null,
                assigned_user_ids: normalizedIds.length ? normalizedIds : null,
                sort_order: slotData.sort_order ?? i,
              },
              { transaction },
            );
            slotsToKeep.add(created.id);
          }
        }

        // Delete only slots that are no longer in the payload
        const slotsToDelete = existingSlots.filter(
          (s) => !slotsToKeep.has(s.id),
        );
        if (slotsToDelete.length > 0) {
          await LibrarianAttendanceSlot.destroy({
            where: { id: { [Op.in]: slotsToDelete.map((s) => s.id) } },
            transaction,
          });
        }
      }

      return LibrarianAttendanceTemplate.findByPk(id, {
        include: attendanceTemplateInclude,
        transaction,
      });
    });
  }

  async deleteAttendanceTemplate(id: string) {
    const template = await LibrarianAttendanceTemplate.findByPk(id);
    if (!template) return null;
    await template.destroy();
    return template;
  }

  async listJournalTemplates() {
    return LibrarianJournalTemplate.findAll({
      include: journalTemplateInclude,
      order: [["created_at", "DESC"]],
    });
  }

  async createJournalTemplate(payload: any) {
    return sequelize.transaction(async (transaction) => {
      const isActive = payload.is_active ?? true;
      if (isActive) {
        await LibrarianJournalTemplate.update(
          { is_active: false },
          { where: {}, transaction },
        );
      }
      const template = await LibrarianJournalTemplate.create(
        {
          name: payload.name,
          description: payload.description ?? null,
          is_active: isActive,
        },
        { transaction },
      );

      await LibrarianJournalField.bulkCreate(
        payload.fields.map((field: any, index: number) => ({
          template_id: template.id,
          key: field.key,
          label: field.label,
          field_type: field.field_type,
          options: field.options ?? null,
          required: field.required ?? false,
          sort_order: field.sort_order ?? index,
        })),
        { transaction },
      );

      return LibrarianJournalTemplate.findByPk(template.id, {
        include: journalTemplateInclude,
        transaction,
      });
    });
  }

  async updateJournalTemplate(id: string, payload: any) {
    return sequelize.transaction(async (transaction) => {
      const template = await LibrarianJournalTemplate.findByPk(id, {
        transaction,
      });
      if (!template) return null;

      if (payload.is_active === true) {
        await LibrarianJournalTemplate.update(
          { is_active: false },
          { where: { id: { [Op.ne]: id } }, transaction },
        );
      }

      await template.update(
        {
          ...(payload.name !== undefined ? { name: payload.name } : {}),
          ...(payload.description !== undefined
            ? { description: payload.description ?? null }
            : {}),
          ...(payload.is_active !== undefined
            ? { is_active: payload.is_active }
            : {}),
        },
        { transaction },
      );

      if (payload.fields) {
        await LibrarianJournalField.destroy({
          where: { template_id: id },
          transaction,
        });

        await LibrarianJournalField.bulkCreate(
          payload.fields.map((field: any, index: number) => ({
            template_id: id,
            key: field.key,
            label: field.label,
            field_type: field.field_type,
            options: field.options ?? null,
            required: field.required ?? false,
            sort_order: field.sort_order ?? index,
          })),
          { transaction },
        );
      }

      return LibrarianJournalTemplate.findByPk(id, {
        include: journalTemplateInclude,
        transaction,
      });
    });
  }

  async deleteJournalTemplate(id: string) {
    const template = await LibrarianJournalTemplate.findByPk(id);
    if (!template) return null;
    await template.destroy();
    return template;
  }

  async attendanceSchedule(date: string, _currentUser: AuthPayload) {
    const day = parseDayOfWeek(date);

    let template = await LibrarianAttendanceTemplate.findOne({
      where: { is_active: true },
      include: attendanceTemplateInclude,
    });

    if (!template) {
      const fixed = await this.ensureFixedAttendanceTemplateAndSlots();
      template = fixed.template;
      const slots = (fixed.slots as any[]).filter(
        (slot) => slot.day_of_week === day,
      );
      return slots.map((slot) => ({
        ...(slot.toJSON() as Record<string, unknown>),
        template: {
          id: template!.id,
          name: template!.name,
          description: template!.description,
          is_active: template!.is_active,
        },
      }));
    }

    const filteredSlots = ((template as any).slots || []).filter(
      (slot: any) => slot.day_of_week === day,
    );

    return filteredSlots.map((slot: any) => {
      const payload = slot.toJSON() as Record<string, unknown>;
      return {
        ...payload,
        template: {
          id: template!.id,
          name: template!.name,
          description: template!.description,
          is_active: template!.is_active,
        },
      };
    });
  }

  async updateAttendanceAssignments(payload: {
    assignments: Array<{
      slot_id: string;
      assigned_user_id?: string | null;
      assigned_user_ids?: string[] | null;
    }>;
  }) {
    return sequelize.transaction(async (transaction) => {
      const { template, slots } =
        await this.ensureFixedAttendanceTemplateAndSlots(transaction);
      const slotById = new Map<string, any>();
      (slots as any[]).forEach((slot) => {
        slotById.set(slot.id, slot);
      });

      const allAssignedUserIds = new Set<string>();
      payload.assignments.forEach((assignment) => {
        const ids = Array.isArray(assignment.assigned_user_ids)
          ? assignment.assigned_user_ids
          : assignment.assigned_user_id
            ? [assignment.assigned_user_id]
            : [];
        ids.filter(Boolean).forEach((id) => allAssignedUserIds.add(id));
      });

      if (allAssignedUserIds.size > 0) {
        const existingUsers = await User.findAll({
          where: {
            id: { [Op.in]: [...allAssignedUserIds] },
            is_active: true,
          },
          attributes: ["id"],
          transaction,
        });
        if (existingUsers.length !== allAssignedUserIds.size) {
          throw new Error("One or more selected users are invalid");
        }
      }

      for (const assignment of payload.assignments) {
        const slot = slotById.get(assignment.slot_id);
        if (!slot) {
          throw new Error("Invalid serving slot");
        }

        const normalizedIds = Array.isArray(assignment.assigned_user_ids)
          ? [...new Set(assignment.assigned_user_ids.filter(Boolean))]
          : assignment.assigned_user_id
            ? [assignment.assigned_user_id]
            : [];

        await slot.update(
          {
            assigned_user_id: normalizedIds[0] ?? null,
            assigned_user_ids: normalizedIds.length ? normalizedIds : null,
          },
          { transaction },
        );
      }

      const refreshed =
        await this.ensureFixedAttendanceTemplateAndSlots(transaction);

      return {
        ...(template.toJSON() as any),
        slots: (refreshed.slots as any[]).map((slot) => slot.toJSON()),
      };
    });
  }

  async listAttendanceLogs(
    filters: {
      from?: string;
      to?: string;
      user_id?: string;
      template_id?: string;
    },
    currentUser: AuthPayload,
  ) {
    const where: Record<string, any> = {};

    if (filters.from || filters.to) {
      where.service_date = {};
      if (filters.from) where.service_date[Op.gte] = filters.from;
      if (filters.to) where.service_date[Op.lte] = filters.to;
    }

    if (filters.template_id) where.template_id = filters.template_id;

    if (!isAdminLike(currentUser.role)) {
      where.user_id = currentUser.id;
    } else if (filters.user_id) {
      where.user_id = filters.user_id;
    }

    return LibrarianAttendanceLog.findAll({
      where,
      include: [
        {
          association: "template",
          attributes: ["id", "name"],
        },
        {
          association: "slot",
          attributes: ["id", "day_of_week", "start_time", "end_time", "label"],
        },
        {
          association: "user",
          attributes: ["id", "full_name", "email"],
        },
      ],
      order: [
        ["service_date", "DESC"],
        ["created_at", "DESC"],
      ],
    });
  }

  async createAttendanceLog(payload: any, currentUser: AuthPayload) {
    return sequelize.transaction(async (transaction) => {
      const slot = await LibrarianAttendanceSlot.findByPk(payload.slot_id, {
        include: [{ association: "template" }],
        transaction,
      });

      if (!slot || slot.template_id !== payload.template_id) {
        throw new Error("Invalid slot/template selection");
      }

      let userIds: string[] = [];
      if (Array.isArray(payload.user_ids) && payload.user_ids.length) {
        userIds = payload.user_ids;
      } else if (payload.user_id) {
        userIds = [payload.user_id];
      } else if (slot.assigned_user_id) {
        userIds = [slot.assigned_user_id];
      } else if (
        Array.isArray(slot.assigned_user_ids) &&
        slot.assigned_user_ids.length
      ) {
        userIds = slot.assigned_user_ids;
      } else {
        userIds = [currentUser.id];
      }

      const uniqueUserIds = [...new Set(userIds.filter(Boolean))];
      if (!uniqueUserIds.length) {
        throw new Error("At least one user is required");
      }

      const existingUsers = await User.findAll({
        where: {
          id: { [Op.in]: uniqueUserIds },
          is_active: true,
        },
        attributes: ["id"],
        transaction,
      });
      if (existingUsers.length !== uniqueUserIds.length) {
        throw new Error("One or more selected users are invalid");
      }

      const logs = await LibrarianAttendanceLog.bulkCreate(
        uniqueUserIds.map((user_id) => ({
          template_id: payload.template_id,
          slot_id: payload.slot_id,
          user_id,
          service_date: payload.service_date,
          arrival_time: parseDate(payload.arrival_time),
          opening_time: parseDate(payload.opening_time),
          leave_time: parseDate(payload.leave_time),
          notes: payload.notes ?? null,
          service_events: payload.service_events ?? null,
        })),
        { returning: true, transaction },
      );

      return logs;
    });
  }

  async updateAttendanceLog(
    id: string,
    payload: any,
    currentUser: AuthPayload,
  ) {
    return sequelize.transaction(async (transaction) => {
      const log = await LibrarianAttendanceLog.findByPk(id, { transaction });
      if (!log) return null;

      if (!isAdminLike(currentUser.role) && log.user_id !== currentUser.id) {
        throw new Error("Access denied");
      }

      return log.update(
        {
          ...(payload.arrival_time !== undefined
            ? { arrival_time: parseDate(payload.arrival_time) }
            : {}),
          ...(payload.opening_time !== undefined
            ? { opening_time: parseDate(payload.opening_time) }
            : {}),
          ...(payload.leave_time !== undefined
            ? { leave_time: parseDate(payload.leave_time) }
            : {}),
          ...(payload.notes !== undefined
            ? { notes: payload.notes ?? null }
            : {}),
          ...(payload.service_events !== undefined
            ? { service_events: payload.service_events ?? null }
            : {}),
        },
        { transaction },
      );
    });
  }

  async listJournalEntries(
    filters: {
      from?: string;
      to?: string;
      user_id?: string;
      template_id?: string;
    },
    currentUser: AuthPayload,
  ) {
    const where: Record<string, any> = {};

    if (filters.from || filters.to) {
      where.service_date = {};
      if (filters.from) where.service_date[Op.gte] = filters.from;
      if (filters.to) where.service_date[Op.lte] = filters.to;
    }

    if (filters.template_id) where.template_id = filters.template_id;

    const sharedUserConstraint = (userId: string) => ({
      [Op.or]: [
        { user_id: userId },
        {
          field_values: {
            [Op.contains]: {
              _shared_user_ids: [userId],
            },
          },
        },
      ],
    });

    if (!isAdminLike(currentUser.role)) {
      Object.assign(where, sharedUserConstraint(currentUser.id));
    } else if (filters.user_id) {
      Object.assign(where, sharedUserConstraint(filters.user_id));
    }

    return LibrarianJournalEntry.findAll({
      where,
      include: [
        {
          association: "template",
          attributes: ["id", "name"],
        },
        {
          association: "user",
          attributes: ["id", "full_name", "email"],
        },
      ],
      order: [
        ["service_date", "DESC"],
        ["created_at", "DESC"],
      ],
    });
  }

  async journalTrafficAnalytics(
    filters: {
      from?: string;
      to?: string;
      user_id?: string;
      template_id?: string;
    },
    currentUser: AuthPayload,
  ) {
    const today = new Date();
    const to = filters.to || today.toISOString().slice(0, 10);
    const from =
      filters.from ||
      new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

    const where: Record<string, any> = {
      service_date: {
        [Op.gte]: from,
        [Op.lte]: to,
      },
    };

    if (filters.template_id) where.template_id = filters.template_id;

    const sharedUserConstraint = (userId: string) => ({
      [Op.or]: [
        { user_id: userId },
        {
          field_values: {
            [Op.contains]: {
              _shared_user_ids: [userId],
            },
          },
        },
      ],
    });

    if (!isAdminLike(currentUser.role)) {
      Object.assign(where, sharedUserConstraint(currentUser.id));
    } else if (filters.user_id) {
      Object.assign(where, sharedUserConstraint(filters.user_id));
    }

    const entries = await LibrarianJournalEntry.findAll({
      where,
      include: [
        {
          association: "template",
          attributes: ["id", "name"],
          include: [
            {
              association: "fields",
              attributes: [
                "id",
                "key",
                "label",
                "field_type",
                "options",
                "required",
                "sort_order",
              ],
            },
          ],
        },
        {
          association: "user",
          attributes: ["id", "full_name", "email"],
        },
      ],
      order: [
        ["service_date", "ASC"],
        ["created_at", "ASC"],
      ],
    });

    const byDay = dayLabels.map((label, day_of_week) => ({
      day_of_week,
      label,
      user_count: 0,
      entries: 0,
    }));

    const byHour = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, "0")}:00`,
      user_count: 0,
      entries: 0,
    }));

    const heatmapRows = dayLabels.map((label, day_of_week) => ({
      day_of_week,
      label,
      hours: Array.from({ length: 24 }, (_, hour) => ({
        hour,
        label: `${String(hour).padStart(2, "0")}:00`,
        user_count: 0,
        entries: 0,
      })),
    }));

    const dailyTrendMap = new Map<
      string,
      { date: string; user_count: number; entries: number }
    >();
    const timeSlotMap = new Map<
      string,
      { slot: string; user_count: number; entries: number }
    >();
    const librarianMap = new Map<
      string,
      {
        user_id: string;
        full_name: string;
        entries: number;
        estimated_users: number;
      }
    >();
    const sessionMap = new Map<
      string,
      {
        entry: any;
        estimated_users: number;
        strategy: "keyword_match" | "numeric_fallback" | "none";
        user_ids: Set<string>;
      }
    >();
    const userNameById = new Map<string, string>();

    let totalEstimatedUsers = 0;
    let keywordMatchedEntries = 0;
    let numericFallbackEntries = 0;
    let zeroMetricEntries = 0;

    const allSessionUserIds = new Set<string>();

    entries.forEach((entry: any) => {
      if (entry.user_id) {
        userNameById.set(entry.user_id, entry.user?.full_name || "Unknown");
      }
      const sessionUserIds = new Set<string>(
        getSharedUserIdsFromFieldValues(entry.field_values),
      );
      if (entry.user_id) {
        sessionUserIds.add(entry.user_id);
      }
      sessionUserIds.forEach((id) => allSessionUserIds.add(id));
      const inferred = inferEntryUserCount(
        this.getEntryAnalyticsFields(entry),
        entry.field_values || {},
      );
      const sessionKey = getJournalAnalyticsSessionKey(entry);
      const session = sessionMap.get(sessionKey);
      if (session) {
        sessionUserIds.forEach((id) => session.user_ids.add(id));
        if (inferred.count > session.estimated_users) {
          session.estimated_users = inferred.count;
          session.strategy = inferred.strategy;
        }
      } else {
        sessionMap.set(sessionKey, {
          entry,
          estimated_users: inferred.count,
          strategy: inferred.strategy,
          user_ids: sessionUserIds,
        });
      }
    });

    const missingUserIds = Array.from(allSessionUserIds).filter(
      (id) => !userNameById.has(id),
    );
    if (missingUserIds.length) {
      const missingUsers = await User.findAll({
        where: { id: { [Op.in]: missingUserIds } },
        attributes: ["id", "full_name"],
      });
      missingUsers.forEach((user) => {
        userNameById.set(user.id, user.full_name || "Unknown");
      });
    }

    const sessions = Array.from(sessionMap.values());

    sessions.forEach((session) => {
      const entry = session.entry;
      const estimatedUsers = session.estimated_users;
      totalEstimatedUsers += estimatedUsers;

      if (session.strategy === "keyword_match") keywordMatchedEntries += 1;
      else if (session.strategy === "numeric_fallback")
        numericFallbackEntries += 1;
      else zeroMetricEntries += 1;

      const dayOfWeek = parseDayOfWeek(entry.service_date);
      if (Number.isInteger(dayOfWeek) && dayOfWeek >= 0 && dayOfWeek <= 6) {
        byDay[dayOfWeek].user_count += estimatedUsers;
        byDay[dayOfWeek].entries += 1;
      }

      const hour = parseHourFromTime(entry.shift_start);
      if (hour !== null) {
        byHour[hour].user_count += estimatedUsers;
        byHour[hour].entries += 1;
        if (dayOfWeek >= 0 && dayOfWeek <= 6) {
          heatmapRows[dayOfWeek].hours[hour].user_count += estimatedUsers;
          heatmapRows[dayOfWeek].hours[hour].entries += 1;
        }
      }

      const trendRow = dailyTrendMap.get(entry.service_date) || {
        date: entry.service_date,
        user_count: 0,
        entries: 0,
      };
      trendRow.user_count += estimatedUsers;
      trendRow.entries += 1;
      dailyTrendMap.set(entry.service_date, trendRow);

      const slotLabel =
        entry.shift_start && entry.shift_end
          ? `${entry.shift_start} - ${entry.shift_end}`
          : entry.shift_start
            ? entry.shift_start
            : "Unknown";
      const slotRow = timeSlotMap.get(slotLabel) || {
        slot: slotLabel,
        user_count: 0,
        entries: 0,
      };
      slotRow.user_count += estimatedUsers;
      slotRow.entries += 1;
      timeSlotMap.set(slotLabel, slotRow);

      const userIds = Array.from(session.user_ids).filter(Boolean);
      const weight = userIds.length ? estimatedUsers / userIds.length : 0;
      userIds.forEach((librarianId) => {
        const librarianRow = librarianMap.get(librarianId) || {
          user_id: librarianId,
          full_name: userNameById.get(librarianId) || "Unknown",
          entries: 0,
          estimated_users: 0,
        };
        librarianRow.entries += 1;
        librarianRow.estimated_users = Number(
          (librarianRow.estimated_users + weight).toFixed(2),
        );
        librarianMap.set(librarianId, librarianRow);
      });
    });

    const peakDay = byDay.reduce((best, row) =>
      row.user_count > best.user_count ? row : best,
    );
    const peakHour = byHour.reduce((best, row) =>
      row.user_count > best.user_count ? row : best,
    );

    const topTimeSlots = Array.from(timeSlotMap.values())
      .sort((a, b) => b.user_count - a.user_count)
      .slice(0, 12);

    const byLibrarian = Array.from(librarianMap.values()).sort(
      (a, b) => b.estimated_users - a.estimated_users,
    );

    const dailyTrend = Array.from(dailyTrendMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date),
    );

    return {
      range: { from, to },
      summary: {
        total_entries: sessions.length,
        total_estimated_users: totalEstimatedUsers,
        average_users_per_entry: sessions.length
          ? Number((totalEstimatedUsers / sessions.length).toFixed(2))
          : 0,
        peak_day: peakDay?.label || null,
        peak_day_user_count: peakDay?.user_count || 0,
        peak_hour: peakHour?.label || null,
        peak_hour_user_count: peakHour?.user_count || 0,
        keyword_matched_entries: keywordMatchedEntries,
        numeric_fallback_entries: numericFallbackEntries,
        zero_metric_entries: zeroMetricEntries,
      },
      by_day_of_week: byDay,
      by_hour_of_day: byHour,
      heatmap: heatmapRows,
      daily_trend: dailyTrend,
      top_time_slots: topTimeSlots,
      by_librarian: byLibrarian,
    };
  }

  async createJournalEntry(payload: any, currentUser: AuthPayload) {
    return sequelize.transaction(async (transaction) => {
      const template = await this.ensureFixedJournalTemplate(transaction);

      let userIds: string[] = [];
      if (Array.isArray(payload.user_ids) && payload.user_ids.length) {
        userIds = payload.user_ids;
      } else if (payload.user_id) {
        userIds = [payload.user_id];
      } else {
        userIds = [currentUser.id];
      }

      const uniqueUserIds = [...new Set(userIds.filter(Boolean))];
      if (
        !isAdminLike(currentUser.role) &&
        !uniqueUserIds.includes(currentUser.id)
      ) {
        uniqueUserIds.unshift(currentUser.id);
      }
      if (!uniqueUserIds.length) {
        throw new Error("At least one user is required");
      }

      const validUsers = await User.findAll({
        where: {
          id: { [Op.in]: uniqueUserIds },
          is_active: true,
          ...(!isAdminLike(currentUser.role) ? { role: "LIBRARIAN" } : {}),
        },
        attributes: ["id", "role", "is_active"],
        transaction,
      });
      if (validUsers.length !== uniqueUserIds.length) {
        throw new Error("One or more selected users are invalid");
      }

      const existingEntries = await LibrarianJournalEntry.findAll({
        where: {
          template_id: template.id,
          service_date: payload.service_date,
          shift_start: payload.shift_start ?? null,
          shift_end: payload.shift_end ?? null,
          ...(payload.serving_slot_id
            ? { slot_id: payload.serving_slot_id }
            : {}),
        },
        attributes: ["id"],
        transaction,
      });
      if (existingEntries.length) {
        throw new Error(
          "Journal entry already exists for this serving period on this date",
        );
      }

      const values = sanitizeFieldValues(
        fixedJournalFields,
        payload.field_values || {},
      );
      const ownerUserId = uniqueUserIds.includes(currentUser.id)
        ? currentUser.id
        : uniqueUserIds[0];
      const persistedFieldValues =
        uniqueUserIds.length > 1
          ? {
              ...values,
              _shared_user_ids: uniqueUserIds,
            }
          : values;

      const entry = await LibrarianJournalEntry.create(
        {
          template_id: template.id,
          slot_id: payload.serving_slot_id ?? null,
          user_id: ownerUserId,
          service_date: payload.service_date,
          shift_start: payload.shift_start ?? null,
          shift_end: payload.shift_end ?? null,
          notes: payload.notes ?? null,
          field_values: persistedFieldValues,
        },
        { transaction },
      );

      return entry;
    });
  }

  async updateJournalEntry(id: string, payload: any, currentUser: AuthPayload) {
    return sequelize.transaction(async (transaction) => {
      const entry = await LibrarianJournalEntry.findByPk(id, {
        include: [
          {
            association: "template",
            include: [
              {
                association: "fields",
              },
            ],
          },
        ],
        transaction,
      });
      if (!entry) return null;

      const sharedUserIds = getSharedUserIdsFromFieldValues(entry.field_values);
      const isOwner = entry.user_id === currentUser.id;
      const isShared = sharedUserIds.includes(currentUser.id);

      if (!isAdminLike(currentUser.role) && !isOwner && !isShared) {
        throw new Error("Access denied");
      }

      let fieldValues = entry.field_values;
      if (payload.field_values !== undefined) {
        const sanitized = sanitizeFieldValues(
          fixedJournalFields,
          payload.field_values || {},
        );
        const fixedKeys = new Set(fixedJournalFields.map((field) => field.key));
        const existingValues =
          typeof entry.field_values === "object" && entry.field_values !== null
            ? (entry.field_values as Record<string, unknown>)
            : {};
        const preservedExisting = Object.fromEntries(
          Object.entries(existingValues).filter(([key]) => !fixedKeys.has(key)),
        );
        fieldValues = {
          ...preservedExisting,
          ...sanitized,
        };
      }

      return entry.update(
        {
          ...(payload.service_date !== undefined
            ? { service_date: payload.service_date }
            : {}),
          ...(payload.serving_slot_id !== undefined
            ? { slot_id: payload.serving_slot_id ?? null }
            : {}),
          ...(payload.shift_start !== undefined
            ? { shift_start: payload.shift_start ?? null }
            : {}),
          ...(payload.shift_end !== undefined
            ? { shift_end: payload.shift_end ?? null }
            : {}),
          ...(payload.notes !== undefined
            ? { notes: payload.notes ?? null }
            : {}),
          ...(payload.field_values !== undefined
            ? { field_values: fieldValues }
            : {}),
        },
        { transaction },
      );
    });
  }

  async listAssignableUsers() {
    return User.findAll({
      attributes: ["id", "full_name", "email", "role", "is_active"],
      where: { is_active: true },
      order: [["full_name", "ASC"]],
    });
  }
}
