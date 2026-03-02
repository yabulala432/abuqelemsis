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

const parseDate = (value?: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const parseDayOfWeek = (dateString: string) => {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  return date.getUTCDay();
};

const isAdminLike = (role?: string) => role === "SUPER_ADMIN" || role === "ADMIN";

const sanitizeFieldValues = (
  fields: LibrarianJournalField[],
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
          throw new Error(`Field '${field.label}' must have non-negative counts`);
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
    attributes: ["id", "key", "label", "field_type", "options", "required", "sort_order"],
    separate: true,
    order: [
      ["sort_order", "ASC"],
      ["created_at", "ASC"],
    ],
  },
];

export class LibrarianJournalService {
  async listAttendanceTemplates() {
    return LibrarianAttendanceTemplate.findAll({
      include: attendanceTemplateInclude,
      order: [["created_at", "DESC"]],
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
          assigned_user_id: slot.assigned_user_id ?? slot.assigned_user_ids?.[0] ?? null,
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
      const template = await LibrarianAttendanceTemplate.findByPk(id, { transaction });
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
          ...(payload.description !== undefined ? { description: payload.description ?? null } : {}),
          ...(payload.is_active !== undefined ? { is_active: payload.is_active } : {}),
        },
        { transaction },
      );

      if (payload.slots) {
        await LibrarianAttendanceSlot.destroy({
          where: { template_id: id },
          transaction,
        });

        await LibrarianAttendanceSlot.bulkCreate(
          payload.slots.map((slot: any, index: number) => ({
            template_id: id,
            day_of_week: slot.day_of_week,
            start_time: slot.start_time,
            end_time: slot.end_time,
            label: slot.label ?? null,
            assigned_user_id: slot.assigned_user_id ?? slot.assigned_user_ids?.[0] ?? null,
            assigned_user_ids: slot.assigned_user_ids ?? null,
            sort_order: slot.sort_order ?? index,
          })),
          { transaction },
        );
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
      const template = await LibrarianJournalTemplate.findByPk(id, { transaction });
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
          ...(payload.description !== undefined ? { description: payload.description ?? null } : {}),
          ...(payload.is_active !== undefined ? { is_active: payload.is_active } : {}),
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

  async attendanceSchedule(date: string, currentUser: AuthPayload) {
    const where: Record<string, unknown> = {
      day_of_week: parseDayOfWeek(date),
    };

    if (!isAdminLike(currentUser.role)) {
      where[Op.or] = [
        { assigned_user_id: currentUser.id },
        { assigned_user_ids: { [Op.contains]: [currentUser.id] } },
      ];
    }

    return LibrarianAttendanceSlot.findAll({
      where,
      include: [
        {
          association: "template",
          attributes: ["id", "name", "description", "is_active"],
          where: { is_active: true },
        },
        {
          association: "assigned_user",
          attributes: ["id", "full_name", "email", "role"],
        },
      ],
      order: [
        ["start_time", "ASC"],
        ["end_time", "ASC"],
      ],
    });
  }

  async listAttendanceLogs(
    filters: { from?: string; to?: string; user_id?: string; template_id?: string },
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
    const slot = await LibrarianAttendanceSlot.findByPk(payload.slot_id);
    if (!slot || slot.template_id !== payload.template_id) {
      throw new Error("Invalid slot/template selection");
    }

    let userIds: string[] = [];
    if (isAdminLike(currentUser.role)) {
      if (Array.isArray(payload.user_ids) && payload.user_ids.length) {
        userIds = payload.user_ids;
      } else if (payload.user_id) {
        userIds = [payload.user_id];
      } else if (slot.assigned_user_id) {
        userIds = [slot.assigned_user_id];
      } else if (Array.isArray(slot.assigned_user_ids) && slot.assigned_user_ids.length) {
        userIds = slot.assigned_user_ids;
      } else {
        userIds = [currentUser.id];
      }
    } else {
      userIds = [currentUser.id];
    }

    const uniqueUserIds = [...new Set(userIds.filter(Boolean))];
    if (!uniqueUserIds.length) {
      throw new Error("At least one user is required");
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
      { returning: true },
    );

    return logs;
  }

  async updateAttendanceLog(id: string, payload: any, currentUser: AuthPayload) {
    const log = await LibrarianAttendanceLog.findByPk(id);
    if (!log) return null;

    if (!isAdminLike(currentUser.role) && log.user_id !== currentUser.id) {
      throw new Error("Access denied");
    }

    return log.update({
      ...(payload.arrival_time !== undefined
        ? { arrival_time: parseDate(payload.arrival_time) }
        : {}),
      ...(payload.opening_time !== undefined
        ? { opening_time: parseDate(payload.opening_time) }
        : {}),
      ...(payload.leave_time !== undefined
        ? { leave_time: parseDate(payload.leave_time) }
        : {}),
      ...(payload.notes !== undefined ? { notes: payload.notes ?? null } : {}),
      ...(payload.service_events !== undefined
        ? { service_events: payload.service_events ?? null }
        : {}),
    });
  }

  async listJournalEntries(
    filters: { from?: string; to?: string; user_id?: string; template_id?: string },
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

  async createJournalEntry(payload: any, currentUser: AuthPayload) {
    const template = await LibrarianJournalTemplate.findByPk(payload.template_id, {
      include: [
        {
          association: "fields",
        },
      ],
    });
    if (!template) {
      throw new Error("Journal template not found");
    }

    const user_id = isAdminLike(currentUser.role)
      ? payload.user_id || currentUser.id
      : currentUser.id;

    const existing = await LibrarianJournalEntry.findOne({
      where: {
        template_id: payload.template_id,
        user_id,
        service_date: payload.service_date,
      },
    });
    if (existing) {
      throw new Error("Journal entry already exists for this date");
    }

    const fields = (template as any).fields as LibrarianJournalField[];
    const values = sanitizeFieldValues(fields, payload.field_values || {});

    return LibrarianJournalEntry.create({
      template_id: payload.template_id,
      user_id,
      service_date: payload.service_date,
      shift_start: payload.shift_start ?? null,
      shift_end: payload.shift_end ?? null,
      notes: payload.notes ?? null,
      field_values: values,
    });
  }

  async updateJournalEntry(id: string, payload: any, currentUser: AuthPayload) {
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
    });
    if (!entry) return null;

    if (!isAdminLike(currentUser.role) && entry.user_id !== currentUser.id) {
      throw new Error("Access denied");
    }

    let fieldValues = entry.field_values;
    if (payload.field_values) {
      const template = (entry as any).template;
      fieldValues = sanitizeFieldValues(template.fields || [], payload.field_values);
    }

    return entry.update({
      ...(payload.service_date !== undefined ? { service_date: payload.service_date } : {}),
      ...(payload.shift_start !== undefined ? { shift_start: payload.shift_start ?? null } : {}),
      ...(payload.shift_end !== undefined ? { shift_end: payload.shift_end ?? null } : {}),
      ...(payload.notes !== undefined ? { notes: payload.notes ?? null } : {}),
      ...(payload.field_values !== undefined ? { field_values: fieldValues } : {}),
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
