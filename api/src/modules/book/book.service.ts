import { Op } from "sequelize";
import { BaseService } from "../../shared/base.service";
import sequelize from "../../shared/sequelize";
import { Book } from "./book.model";
import { Content } from "../content/content.model";

const baseBookInclude = [
  {
    association: "section",
    attributes: ["id", "name", "sheet_index", "description"],
  },
  {
    association: "contents",
    attributes: ["id", "name", "description"],
    through: { attributes: [] },
  },
];

export class BookService extends BaseService<Book> {
  constructor() {
    super(Book);
  }

  async create(data: any) {
    const { content_ids, ...bookData } = data;
    return sequelize.transaction(async (transaction) => {
      const book = await Book.create(bookData, { transaction });
      if (Array.isArray(content_ids)) {
        const contents = await Content.findAll({
          where: { id: content_ids },
          transaction,
        });
        await book.setContents(contents, { transaction });
      }
      return Book.findByPk(book.id, { include: baseBookInclude, transaction });
    });
  }

  async update(id: string | number, data: any) {
    const { content_ids, ...bookData } = data;
    return sequelize.transaction(async (transaction) => {
      const book = await Book.findByPk(id, { transaction });
      if (!book) return null;
      await book.update(bookData, { transaction });

      if (content_ids !== undefined) {
        const contents = Array.isArray(content_ids)
          ? await Content.findAll({
              where: { id: content_ids },
              transaction,
            })
          : [];
        await book.setContents(contents, { transaction });
      }

      return Book.findByPk(book.id, { include: baseBookInclude, transaction });
    });
  }

  async findAll(filters: any = {}) {
    const { search, content_id, ...rest } = filters;
    const where: any = { ...rest };
    if (search) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { author: { [Op.iLike]: `%${search}%` } },
        { code: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const include = [...baseBookInclude];
    if (content_id) {
      include[1] = {
        ...baseBookInclude[1],
        where: { id: content_id },
        required: true,
      };
    }

    return Book.findAll({
      where,
      include,
      order: [["created_at", "DESC"]],
    });
  }

  async findAllPaginated(page: number, limit: number, filters: any = {}) {
    const offset = (page - 1) * limit;
    const { search, content_id, ...rest } = filters;
    const where: any = { ...rest };
    if (search) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { author: { [Op.iLike]: `%${search}%` } },
        { code: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const include = [...baseBookInclude];
    if (content_id) {
      include[1] = {
        ...baseBookInclude[1],
        where: { id: content_id },
        required: true,
      };
    }

    return Book.findAndCountAll({
      where,
      offset,
      limit,
      include,
      distinct: true,
      order: [["created_at", "DESC"]],
    });
  }

  async findById(id: string | number): Promise<Book | null> {
    return Book.findByPk(id, { include: baseBookInclude });
  }
}
