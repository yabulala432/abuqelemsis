import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import { User } from "../modules/user/user.model";
import config from "../config/api.config";

export interface AuthPayload {
  id: string;
  email: string;
  role: "SUPER_ADMIN" | "ADMIN" | "LIBRARIAN";
  is_active: boolean;
}

export interface CustomRequest extends Request {
  user?: AuthPayload | Express.User;
  token?: string;
}

export const authenticateHeader = (
  req: CustomRequest,
  res: Response,
  next: NextFunction,
) => {
  const rawAuthHeader =
    req.headers.authorization || (req.headers as any).Authorization;
  const authHeader = Array.isArray(rawAuthHeader)
    ? rawAuthHeader[0]
    : rawAuthHeader;
const token = authHeader
    ? authHeader.startsWith("Bearer ")
      ? authHeader.slice(7)
      : authHeader
    : null;

  if (!token)
    return res.status(401).json({ message: "Unauthorized: Token missing" });

  jwt.verify(token, config.JWT_SECRET, (err: jwt.VerifyErrors | null, user: string | jwt.JwtPayload | undefined) => {
    if (err)
      return res.status(403).json({ message: "Forbidden: Invalid token" });

    req.user = user as AuthPayload;

    next();
  });
};

export const superUserOnly = async (
  req: CustomRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const user_id = req.user.id;
    const user = await User.findByPk(user_id);

    if (!user) return res.status(404).json({ message: "User not found" });

    if (user.role !== "SUPER_ADMIN") {
      return res
        .status(403)
        .json({ message: "Access denied. Super admin only." });
    }

    next();
  } catch (error) {
    next(error);
  }
};

export const requireRoles =
  (...roles: Array<AuthPayload["role"]>) =>
  async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const user_id = req.user.id;
      const user = await User.findByPk(user_id);

      if (!user) return res.status(404).json({ message: "User not found" });

      if (!user.is_active) {
        return res.status(403).json({ message: "Account is inactive" });
      }

      if (!roles.includes(user.role as AuthPayload["role"])) {
        return res.status(403).json({ message: "Access denied" });
      }

      req.user = {
        ...(req.user as AuthPayload),
        role: user.role as AuthPayload["role"],
        is_active: user.is_active,
      };

      next();
    } catch (error) {
      next(error);
    }
  };

export const authorize =
  (_action: string, _resource: string) =>
  async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const user_id = req.user.id;
      const user = await User.findByPk(user_id);

      if (!user) return res.status(404).json({ message: "User not found" });

      if (!user.is_active) {
        return res.status(403).json({ message: "Account is inactive" });
      }

      const role = user.role;
      if (role === "SUPER_ADMIN") return next();

      const permissions: Record<string, Record<string, string[]>> = {
        ADMIN: {
          dashboard: ["read"],
          book: ["read", "create", "update", "delete"],
          section: ["read", "create", "update", "delete"],
          content: ["read", "create", "update", "delete"],
          book_copy: ["read", "create", "update", "delete"],
          inventory_count: ["read", "create", "update", "delete"],
          librarian_journal: ["read", "create", "update", "delete"],
          lending: ["read", "create", "update", "delete"],
          user: ["read", "update", "delete"],
        },
        LIBRARIAN: {
          book: ["read"],
          section: ["read"],
          content: ["read"],
          book_copy: ["read"],
          librarian_journal: ["read", "create", "update"],
          lending: ["read", "create", "update"],
        },
      };

      const allowed = permissions[role]?.[_resource]?.includes(_action);
      if (!allowed) {
        return res.status(403).json({ message: "Access denied" });
      }

      return next();
    } catch (error) {
      next(error);
    }
  };

export const getUserHeader = authenticateHeader;

export default {
  authenticateHeader,
  authorize,
  getUserHeader,
  superUserOnly,
};
