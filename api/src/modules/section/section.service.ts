import { BaseService } from "../../shared/base.service";
import { Section } from "./section.model";

export class SectionService extends BaseService<Section> {
  constructor() {
    super(Section);
  }

  async findAll(filters: any = {}) {
    const where = {
      ...filters,
    };

    return Section.findAll({
      where,
      order: [
        ["sheet_index", "ASC"],
        ["name", "ASC"],
      ],
    });
  }

  async findAllPaginated(page: number, limit: number, filters: any = {}) {
    const offset = (page - 1) * limit;
    const where = {
      ...filters,
    };

    return Section.findAndCountAll({
      where,
      offset,
      limit,
      order: [
        ["sheet_index", "ASC"],
        ["name", "ASC"],
      ],
    });
  }
}
