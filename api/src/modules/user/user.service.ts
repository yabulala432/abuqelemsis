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

  async resetPassword(userId: string, newPassword: string) {
    const user = await User.scope("withSensitive").findByPk(userId);
    if (!user) return null;
    await user.update({ password: newPassword });
    return user;
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await User.scope("withSensitive").findByPk(userId);
    if (!user) return null;
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      throw new Error("Current password is incorrect");
    }
    await user.update({ password: newPassword });
    return user;
  }
}
