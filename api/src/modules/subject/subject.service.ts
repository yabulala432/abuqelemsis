import { BaseService } from "../../shared/base.service";
import { Subject } from "./subject.model";

export class SubjectService extends BaseService<Subject> {
  constructor() {
    super(Subject);
  }

  async findAll(filters: any = {}) {
    const where = {
      ...filters,
    };

    return Subject.findAll({
      where,
      order: [["name", "ASC"]],
    });
  }

  async findAllPaginated(page: number, limit: number, filters: any = {}) {
    const offset = (page - 1) * limit;
    const where = {
      ...filters,
    };

    return Subject.findAndCountAll({
      where,
      offset,
      limit,
      order: [["name", "ASC"]],
    });
  }
}
