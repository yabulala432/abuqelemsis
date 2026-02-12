import { NextFunction, Response } from "express";
import { ZodError } from "zod";
import { UniqueConstraintError } from "sequelize";

import { CustomRequest } from "../../middlewares/auth.middleware";
import { BaseController } from "../../shared/base.controller";
import { CreateUserSchema, UpdateUserSchema } from "./user.dto";
import { User } from "./user.model";
import { UserService } from "./user.service";

export class UserController extends BaseController<User> {
  constructor() {
    super(new UserService(), CreateUserSchema, UpdateUserSchema);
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
}
