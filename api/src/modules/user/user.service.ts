import { BaseService } from "../../shared/base.service";
import { User } from "./user.model";

export class UserService extends BaseService<User> {
  constructor() {
    super(User);
  }

  async findAll(filters: any = {}) {
    const where = {
      ...filters,
    };

    return User.findAll({
      where,
      order: [["created_at", "DESC"]],
    });
  }

  async findAllPaginated(page: number, limit: number, filters: any = {}) {
    const offset = (page - 1) * limit;
    const where = {
      ...filters,
    };

    return User.findAndCountAll({
      where,
      offset,
      limit,
      order: [["created_at", "DESC"]],
    });
  }
}
