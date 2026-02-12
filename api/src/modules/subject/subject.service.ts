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
}
