import { BaseService } from "../../shared/base.service";
import { Content } from "./content.model";

export class ContentService extends BaseService<Content> {
  constructor() {
    super(Content);
  }

  async findAll(filters: any = {}) {
    const where = {
      ...filters,
    };

    return Content.findAll({
      where,
      order: [["name", "ASC"]],
    });
  }

  async findAllPaginated(page: number, limit: number, filters: any = {}) {
    const offset = (page - 1) * limit;
    const where = {
      ...filters,
    };

    return Content.findAndCountAll({
      where,
      offset,
      limit,
      order: [["name", "ASC"]],
    });
  }
}
