import { NextFunction, Response } from "express";
import { ZodError } from "zod";
import { UniqueConstraintError } from "sequelize";

import { CustomRequest } from "../../middlewares/auth.middleware";
import { BaseController } from "../../shared/base.controller";
import { ChangePasswordSchema, CreateUserSchema, UpdateUserSchema } from "./user.dto";
import { User } from "./user.model";
import { UserService } from "./user.service";
import config from "../../config/api.config";

export class UserController extends BaseController<User> {
  constructor() {
    super(new UserService(), CreateUserSchema, UpdateUserSchema);
  }

  private getParamId(req: CustomRequest): string | undefined {
    const rawId = req.params.id;
    return Array.isArray(rawId) ? rawId[0] : rawId;
  }

  create = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (this.createSchema) {
        const parsed = this.createSchema.safeParse(req.body);
        if (!parsed.success) {
          const errors = parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          }));

          return res.status(400).json({
            message: "Validation failed",
            errors,
          });
        }
      }

      const data = await this.service.create(req.body);
      return res.status(201).json(data);
    } catch (err: any) {
      if (err instanceof UniqueConstraintError) {
        return res.status(400).json({
          message: "Validation failed",
          errors: err.errors.map((e) => ({
            path: e.path,
            message: `${e.path} must be unique`,
          })),
        });
      }

      if (err instanceof ZodError) {
        const errors = err.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }));
        return res.status(400).json({
          message: "Validation failed",
          errors,
        });
      }
      next(err);
    }
  };

  update = async (req: CustomRequest, res: Response, next?: NextFunction) => {
    try {
      const id = this.getParamId(req);
      if (!id) {
        return res.status(400).json({ message: "Invalid ID" });
      }

      if (this.updateSchema) {
        const parsed = this.updateSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            message: "Validation failed",
            errors: parsed.error.issues,
          });
        }
      }

      const requester = req.user as any;
      if (requester?.role === "SUPER_ADMIN" && requester?.id === id) {
        if (req.body?.is_active === false) {
          return res.status(400).json({
            message: "Super admins cannot deactivate themselves.",
          });
        }
      }

      if (requester?.role === "ADMIN") {
        const target = await User.findByPk(id);
        if (!target) {
          return res.status(404).json({ message: "Not found" });
        }

        if (target.role === "SUPER_ADMIN" || target.role === "ADMIN") {
          return res
            .status(403)
            .json({ message: "Admins cannot modify admins or super admins." });
        }

        if (req.body?.role && req.body.role !== "LIBRARIAN") {
          return res
            .status(403)
            .json({ message: "Admins can only assign librarian role." });
        }
      }

      const data = await this.service.update(id, req.body);
      if (!data) {
        return res.status(404).json({ message: "Not found" });
      }

      return res.json(data);
    } catch (err: any) {
      return res.status(500).json({ message: err.message });
    }
  };

  delete = async (req: CustomRequest, res: Response, next?: NextFunction) => {
    try {
      const id = this.getParamId(req);
      if (!id) {
        return res.status(400).json({ message: "Invalid ID" });
      }

      const requester = req.user as any;
      if (requester?.id === id) {
        return res.status(400).json({ message: "Users cannot delete themselves." });
      }

      if (requester?.role === "ADMIN") {
        const target = await User.findByPk(id);
        if (!target) {
          return res.status(404).json({ message: "Not found" });
        }
        if (target.role === "SUPER_ADMIN" || target.role === "ADMIN") {
          return res
            .status(403)
            .json({ message: "Admins cannot delete admins or super admins." });
        }
      }

      const data = await this.service.delete(id);
      if (!data) {
        return res.status(404).json({ message: "Not found" });
      }
      return res.json({ message: "Deleted successfully" });
    } catch (err: any) {
      return res.status(500).json({ message: err.message });
    }
  };

  resetPassword = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      const id = this.getParamId(req);
      if (!id) {
        return res.status(400).json({ message: "Invalid ID" });
      }

      const requester = req.user as any;
      if (requester?.id === id) {
        return res.status(400).json({ message: "Use change password to update your password." });
      }

      if (requester?.role === "ADMIN") {
        const target = await User.findByPk(id);
        if (!target) {
          return res.status(404).json({ message: "Not found" });
        }
        if (target.role === "SUPER_ADMIN" || target.role === "ADMIN") {
          return res
            .status(403)
            .json({ message: "Admins cannot reset admins or super admins." });
        }
      }

      const data = await (this.service as UserService).resetPassword(
        id,
        config.DEFAULT_PASSWORD || "ChangeMe123!",
      );
      if (!data) {
        return res.status(404).json({ message: "Not found" });
      }

      return res.json({
        message: "Password reset successfully",
        default_password: config.DEFAULT_PASSWORD || "ChangeMe123!",
      });
    } catch (err: any) {
      next(err);
    }
  };

  changePassword = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      const userId = typeof req.user?.id === "string" ? req.user.id : undefined;
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const parsed = ChangePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }

      const data = await (this.service as UserService).changePassword(
        userId,
        parsed.data.current_password,
        parsed.data.new_password,
      );
      if (!data) {
        return res.status(404).json({ message: "Not found" });
      }

      return res.json({ message: "Password updated successfully" });
    } catch (err: any) {
      return res.status(400).json({ message: err.message });
    }
  };
}
