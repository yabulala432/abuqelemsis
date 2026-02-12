import "express";

declare global {
  namespace Express {
    interface User {
      id?: string;
      email?: string;
      role?: "SUPER_ADMIN" | "ADMIN";
      is_active?: boolean;
    }
  }
}

export {};
