import { Request, Response, NextFunction } from "express";
import { AuthService } from "./auth.service";
import { ZodError } from "zod";
import config from "../../config/api.config";
import {
  CreateUserSchema,
  RefreshSchema,
  UserLoginSchema,
} from "../user/user.dto";
import { CustomRequest } from "../../middlewares/auth.middleware";
import { HttpError } from "../../errors/errors";

export class AuthController {
  private authService = new AuthService();

  login = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = UserLoginSchema.parse(req.body);
      const result = await this.authService.login(parsed.email, parsed.password);

      res.cookie("refresh_token", result.refreshToken, {
        httpOnly: true,
        secure: config.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: config.REFRESH_EXPIRES_IN,
      });

      res.json({
        token: result.accessToken,
        user: result.user,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        const errors = error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }));
        return res.status(400).json({
          message: "Validation failed",
          errors,
        });
      }
      next(error);
    }
  };

  refresh = async (req: Request, res: Response, next: NextFunction) => {
    const token = req.cookies?.refresh_token;

    if (!token) {
      return res.status(401).json({ message: "Refresh token missing" });
    }

    try {
      const tokens = await this.authService.refreshTokens(token);
      res.cookie("refresh_token", tokens.refreshToken, {
        httpOnly: true,
        secure: config.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: config.REFRESH_EXPIRES_IN,
      });

      res.json({ token: tokens.accessToken });
    } catch (error) {
      if (error instanceof ZodError) {
        const errors = error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }));
        return res.status(400).json({
          message: "Validation failed",
          errors,
        });
      } else if (error instanceof HttpError) {
        return res.status(error.statusCode).json({ message: error.message });
      }
      next(error);
    }
  };

  logout = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = RefreshSchema.parse({
        refresh_token: req.cookies?.refresh_token,
      });
      const tokens = await this.authService.logout(parsed.refresh_token);
      res.clearCookie("refresh_token");
      res.json(tokens);
    } catch (error) {
      if (error instanceof ZodError) {
        const errors = error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }));
        return res.status(400).json({
          message: "Validation failed",
          errors,
        });
      } else if (error instanceof HttpError) {
        return res.status(error.statusCode).json({ message: error.message });
      }
      next(error);
    }
  };

  identify = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      res.json(req.user);
    } catch (error) {
      next(error);
    }
  };

  getProfile = async (req: Request, res: Response) => {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    res.json({ user: req.user });
  };

  signUp = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = CreateUserSchema.parse(req.body);
      await this.authService.signUp(parsed);
      res.status(200).json({ message: "User Created" });
    } catch (error: any) {
      if (error instanceof ZodError) {
        const errors = error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }));
        return res.status(400).json({
          message: "Validation failed",
          errors,
        });
      }

      next(error);
    }
  };
}
