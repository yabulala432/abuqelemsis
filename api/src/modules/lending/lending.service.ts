import { Op } from "sequelize";
import sequelize from "../../shared/sequelize";
import { AuthPayload } from "../../middlewares/auth.middleware";
import { Book } from "../book/book.model";
import { BookCopy } from "../book-copy/book-copy.model";
import { User } from "../user/user.model";
import { Borrower } from "./borrower.model";
import { BookLoan } from "./book-loan.model";
import { BookIncident } from "./book-incident.model";

const toDateOnly = (value?: string | null) => {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Date().toISOString().slice(0, 10);
};

const parseDate = (value?: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const loanInclude: any = [
  {
    association: "borrower",
    attributes: ["id", "full_name", "phone", "email", "is_authorized", "is_active"],
  },
  {
    association: "book_copy",
    attributes: ["id", "copy_label", "copy_number", "status", "book_id"],
    include: [
      {
        association: "book",
        attributes: ["id", "code", "title", "author", "section_id"],
        include: [
          {
            association: "section",
            attributes: ["id", "name"],
          },
        ],
      },
    ],
  },
  {
    association: "issued_by_user",
    attributes: ["id", "full_name", "email"],
  },
  {
    association: "returned_by_user",
    attributes: ["id", "full_name", "email"],
  },
];

const incidentInclude: any = [
  {
    association: "book_copy",
    attributes: ["id", "copy_label", "copy_number", "status", "book_id"],
    include: [
      {
        association: "book",
        attributes: ["id", "code", "title", "author", "section_id"],
        include: [
          {
            association: "section",
            attributes: ["id", "name"],
          },
        ],
      },
    ],
  },
  {
    association: "reported_by_user",
    attributes: ["id", "full_name", "email"],
  },
];

export class LendingService {
  async listBorrowers(filters: {
    search?: string;
    is_authorized?: string;
    is_active?: string;
  }) {
    const where: any = {};

    if (filters.search) {
      where[Op.or] = [
        { full_name: { [Op.iLike]: `%${filters.search}%` } },
        { phone: { [Op.iLike]: `%${filters.search}%` } },
        { email: { [Op.iLike]: `%${filters.search}%` } },
      ];
    }

    if (filters.is_authorized === "true") where.is_authorized = true;
    if (filters.is_authorized === "false") where.is_authorized = false;
    if (filters.is_active === "true") where.is_active = true;
    if (filters.is_active === "false") where.is_active = false;

    return Borrower.findAll({
      where,
      include: [
        {
          association: "registered_by_user",
          attributes: ["id", "full_name", "email"],
        },
      ],
      order: [["full_name", "ASC"]],
    });
  }

  async createBorrower(payload: any, currentUser: AuthPayload) {
    return Borrower.create({
      ...payload,
      registered_by_user_id: currentUser.id,
    });
  }

  async updateBorrower(id: string, payload: any) {
    const borrower = await Borrower.findByPk(id);
    if (!borrower) return null;
    return borrower.update(payload);
  }

  async listLoans(filters: {
    from?: string;
    to?: string;
    status?: string;
    borrower_id?: string;
    issued_by_user_id?: string;
    search?: string;
  }) {
    const where: any = {};

    if (filters.from || filters.to) {
      where.issue_date = {};
      if (filters.from) where.issue_date[Op.gte] = filters.from;
      if (filters.to) where.issue_date[Op.lte] = filters.to;
    }

    if (filters.status) where.status = filters.status;
    if (filters.borrower_id) where.borrower_id = filters.borrower_id;
    if (filters.issued_by_user_id) where.issued_by_user_id = filters.issued_by_user_id;
    if (filters.search) {
      where[Op.or] = [
        { "$borrower.full_name$": { [Op.iLike]: `%${filters.search}%` } },
        { "$book_copy.book.title$": { [Op.iLike]: `%${filters.search}%` } },
        { "$book_copy.book.code$": { [Op.iLike]: `%${filters.search}%` } },
      ];
    }

    return BookLoan.findAll({
      where,
      include: loanInclude,
      order: [
        ["issue_date", "DESC"],
        ["created_at", "DESC"],
      ],
    });
  }

  async createLoan(payload: any, currentUser: AuthPayload) {
    return sequelize.transaction(async (transaction) => {
      const borrower = await Borrower.findByPk(payload.borrower_id, { transaction });
      if (!borrower) {
        throw new Error("Borrower not found");
      }
      if (!borrower.is_active || !borrower.is_authorized) {
        throw new Error("Borrower is not authorized to borrow books");
      }

      const copy = await BookCopy.findByPk(payload.book_copy_id, { transaction });
      if (!copy) {
        throw new Error("Book copy not found");
      }
      if (copy.status !== "AVAILABLE") {
        throw new Error("This book copy is not available for lending");
      }

      const openLoan = await BookLoan.findOne({
        where: {
          book_copy_id: payload.book_copy_id,
          status: "BORROWED",
          returned_at: null,
        },
        transaction,
      });
      if (openLoan) {
        throw new Error("This book copy is already borrowed");
      }

      const unresolvedIncidents = await BookIncident.count({
        where: {
          book_copy_id: payload.book_copy_id,
          resolved: false,
        },
        transaction,
      });
      if (unresolvedIncidents > 0) {
        throw new Error("This book copy has an unresolved incident and is on hold");
      }

      const issueDate = toDateOnly(payload.issue_date);
      const dueDate = payload.due_date && /^\d{4}-\d{2}-\d{2}$/.test(payload.due_date)
        ? payload.due_date
        : null;

      const loan = await BookLoan.create(
        {
          borrower_id: payload.borrower_id,
          book_copy_id: payload.book_copy_id,
          issued_by_user_id: currentUser.id,
          issue_date: issueDate,
          due_date: dueDate,
          status: "BORROWED",
          notes: payload.notes ?? null,
        },
        { transaction },
      );

      return BookLoan.findByPk(loan.id, {
        include: loanInclude,
        transaction,
      });
    });
  }

  async returnLoan(id: string, payload: any, currentUser: AuthPayload) {
    return sequelize.transaction(async (transaction) => {
      const loan = await BookLoan.findByPk(id, { transaction });
      if (!loan) return null;
      if (loan.status === "RETURNED") {
        throw new Error("Loan is already returned");
      }

      const returnedAt = parseDate(payload.returned_at) || new Date();
      await loan.update(
        {
          status: "RETURNED",
          returned_at: returnedAt,
          returned_by_user_id: currentUser.id,
          ...(payload.notes !== undefined ? { notes: payload.notes ?? null } : {}),
        },
        { transaction },
      );

      return BookLoan.findByPk(loan.id, {
        include: loanInclude,
        transaction,
      });
    });
  }

  async listIncidents(filters: {
    from?: string;
    to?: string;
    incident_type?: string;
    resolved?: string;
    reported_by_user_id?: string;
  }) {
    const where: any = {};

    if (filters.from || filters.to) {
      where.incident_date = {};
      if (filters.from) where.incident_date[Op.gte] = filters.from;
      if (filters.to) where.incident_date[Op.lte] = filters.to;
    }

    if (filters.incident_type) where.incident_type = filters.incident_type;
    if (filters.resolved === "true") where.resolved = true;
    if (filters.resolved === "false") where.resolved = false;
    if (filters.reported_by_user_id) {
      where[Op.or] = [
        { reported_by_user_id: filters.reported_by_user_id },
        { reported_by_user_ids: { [Op.contains]: [filters.reported_by_user_id] } },
      ];
    }

    return BookIncident.findAll({
      where,
      include: incidentInclude,
      order: [
        ["incident_date", "DESC"],
        ["created_at", "DESC"],
      ],
    });
  }

  async createIncident(payload: any, currentUser: AuthPayload) {
    return sequelize.transaction(async (transaction) => {
      const copy = await BookCopy.findByPk(payload.book_copy_id, { transaction });
      if (!copy) {
        throw new Error("Book copy not found");
      }

      let selectedUserIds: string[] = [];
      if (Array.isArray(payload.user_ids)) {
        const rawUserIds = payload.user_ids as unknown[];
        const normalizedIds = rawUserIds.filter(
          (id: unknown): id is string => typeof id === "string" && id.trim().length > 0,
        );
        selectedUserIds = [...new Set(normalizedIds)];
      } else {
        selectedUserIds = [currentUser.id];
      }

      if (selectedUserIds.length) {
        const foundUsers = await User.findAll({
          where: {
            id: { [Op.in]: selectedUserIds },
          },
          attributes: ["id"],
          transaction,
        });
        if (foundUsers.length !== selectedUserIds.length) {
          throw new Error("One or more selected recorders are invalid");
        }
      }
      const primaryUserId = selectedUserIds[0] || null;

      const incident = await BookIncident.create(
        {
          book_copy_id: payload.book_copy_id,
          reported_by_user_id: primaryUserId,
          reported_by_user_ids: selectedUserIds.length ? selectedUserIds : null,
          incident_type: payload.incident_type,
          incident_date: toDateOnly(payload.incident_date),
          description: payload.description ?? null,
          action_taken: payload.action_taken ?? null,
        },
        { transaction },
      );

      if (payload.incident_type === "MISSING") {
        await copy.update({ status: "LOST" }, { transaction });
      } else if (payload.incident_type === "DAMAGED" || payload.incident_type === "RIPPED") {
        if (copy.status === "AVAILABLE") {
          await copy.update({ status: "DAMAGED" }, { transaction });
        }
      }

      return BookIncident.findByPk(incident.id, {
        include: incidentInclude,
        transaction,
      });
    });
  }

  async updateIncident(id: string, payload: any) {
    const incident = await BookIncident.findByPk(id);
    if (!incident) return null;

    return incident.update({
      ...(payload.description !== undefined ? { description: payload.description ?? null } : {}),
      ...(payload.action_taken !== undefined ? { action_taken: payload.action_taken ?? null } : {}),
      ...(payload.resolved !== undefined ? { resolved: payload.resolved } : {}),
      ...(payload.resolved_at !== undefined
        ? { resolved_at: parseDate(payload.resolved_at) }
        : {}),
      ...(payload.resolved_notes !== undefined
        ? { resolved_notes: payload.resolved_notes ?? null }
        : {}),
    });
  }

  async listAvailableCopies(search?: string) {
    const openLoans = await BookLoan.findAll({
      where: {
        status: "BORROWED",
        returned_at: null,
      },
      attributes: ["book_copy_id"],
    });

    const borrowedCopyIds = openLoans.map((loan) => loan.book_copy_id);

    const incidentHoldCopies = await BookIncident.findAll({
      where: { resolved: false },
      attributes: ["book_copy_id"],
      group: ["book_copy_id"],
    });
    const incidentHoldCopyIds = incidentHoldCopies.map((row: any) => row.book_copy_id).filter(Boolean);

    const where: Record<string, any> = {
      status: "AVAILABLE",
    };

    const excludeIds = [...new Set([...borrowedCopyIds, ...incidentHoldCopyIds])];
    if (excludeIds.length) {
      where.id = { [Op.notIn]: excludeIds };
    }

    return BookCopy.findAll({
      where,
      include: [
        {
          association: "book",
          attributes: ["id", "code", "title", "author", "section_id"],
          include: [
            {
              association: "section",
              attributes: ["id", "name"],
            },
          ],
          ...(search
            ? {
                where: {
                  [Op.or]: [
                    { title: { [Op.iLike]: `%${search}%` } },
                    { code: { [Op.iLike]: `%${search}%` } },
                  ],
                },
                required: true,
              }
            : {}),
        },
      ],
      order: [[{ model: Book, as: "book" }, "title", "ASC"]],
      limit: 200,
    });
  }

  async listBookCopies(filters: { search?: string; status?: string; section_id?: string }) {
    const where: Record<string, any> = {};
    const bookWhere: any = {};

    if (filters.status) where.status = filters.status;
    if (filters.section_id) {
      bookWhere.section_id = filters.section_id;
    }
    if (filters.search) {
      bookWhere[Op.or] = [
        { title: { [Op.iLike]: `%${filters.search}%` } },
        { code: { [Op.iLike]: `%${filters.search}%` } },
      ];
    }

    return BookCopy.findAll({
      where,
      include: [
        {
          association: "book",
          attributes: ["id", "code", "title", "author", "section_id"],
          include: [
            {
              association: "section",
              attributes: ["id", "name"],
            },
          ],
          ...(Object.keys(bookWhere).length
            ? {
                where: bookWhere,
                required: true,
              }
            : {}),
        },
      ],
      order: [[{ model: Book, as: "book" }, "title", "ASC"]],
      limit: 300,
    });
  }

  async listLibrarians() {
    return User.findAll({
      where: {
        role: {
          [Op.in]: ["LIBRARIAN", "ADMIN", "SUPER_ADMIN"],
        },
        is_active: true,
      },
      attributes: ["id", "full_name", "email", "role"],
      order: [["full_name", "ASC"]],
    });
  }
}
