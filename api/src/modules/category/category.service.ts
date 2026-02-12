import { BaseService } from "../../shared/base.service";
import { Category } from "./category.model";

export class CategoryService extends BaseService<Category> {
  constructor() {
    super(Category);
  }

  async findAll(filters: any = {}) {
    const where = {
      ...filters,
    };

    return Category.findAll({
      where,
      order: [["name", "ASC"]],
    });
  }

  async findAllPaginated(page: number, limit: number, filters: any = {}) {
    const offset = (page - 1) * limit;
    const where = {
      ...filters,
    };

    return Category.findAndCountAll({
      where,
      offset,
      limit,
      order: [["name", "ASC"]],
    });
  }
}
