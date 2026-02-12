import { Op } from "sequelize";
import { BaseService } from "../../shared/base.service";
import { Book } from "./book.model";

const bookInclude = [
  {
    association: "category",
    attributes: ["id", "code", "name", "description"],
  },
  {
    association: "subject",
    attributes: ["id", "code", "name", "description"],
  },
];

export class BookService extends BaseService<Book> {
  constructor() {
    super(Book);
  }

  async findAll(filters: any = {}) {
    const { search, ...rest } = filters;
    const where: any = { ...rest };
    if (search) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { author: { [Op.iLike]: `%${search}%` } },
        { accession_number: { [Op.iLike]: `%${search}%` } },
      ];
    }

    return Book.findAll({
      where,
      include: bookInclude,
      order: [["created_at", "DESC"]],
    });
  }

  async findAllPaginated(page: number, limit: number, filters: any = {}) {
    const offset = (page - 1) * limit;
    const { search, ...rest } = filters;
    const where: any = { ...rest };
    if (search) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { author: { [Op.iLike]: `%${search}%` } },
        { accession_number: { [Op.iLike]: `%${search}%` } },
      ];
    }

    return Book.findAndCountAll({
      where,
      offset,
      limit,
      include: bookInclude,
      order: [["created_at", "DESC"]],
    });
  }

  async findById(id: string | number): Promise<Book | null> {
    return Book.findByPk(id, { include: bookInclude });
  }
}
