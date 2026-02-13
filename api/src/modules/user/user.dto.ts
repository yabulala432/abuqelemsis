import { z } from "zod";

export const UserRoleSchema = z.enum(["SUPER_ADMIN", "ADMIN", "LIBRARIAN"]);

export const CreateUserSchema = z.object({
  full_name: z
    .string()
    .min(3, "Full name must be at least 3 characters long")
    .max(100, "Full name must be at most 100 characters long")
    .trim(),
  email: z.string().email("Invalid email address").trim(),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters long")
    .max(255, "Password must be at most 255 characters long"),
  role: UserRoleSchema.optional(),
  is_active: z.boolean().optional(),
});

export const UpdateUserSchema = CreateUserSchema.partial();

export const UserLoginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const RefreshSchema = z.object({
  refresh_token: z.string("token required"),
});

export type CreateUserInput = z.infer<typeof CreateUserSchema>;
export type UpdateUserInput = z.infer<typeof UpdateUserSchema>;
export type UserLoginInput = z.infer<typeof UserLoginSchema>;
