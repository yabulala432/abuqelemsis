import { Router } from "express";
import authRoutes from "../modules/auth/auth.routes";
import userRoutes from "../modules/user/user.routes";
import categoryRoutes from "../modules/category/category.routes";
import subjectRoutes from "../modules/subject/subject.routes";
import bookRoutes from "../modules/book/book.routes";
import bookCopyRoutes from "../modules/book-copy/book-copy.routes";
import dashboardRoutes from "../modules/dashboard/dashboard.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/categories", categoryRoutes);
router.use("/subjects", subjectRoutes);
router.use("/books", bookRoutes);
router.use("/book-copies", bookCopyRoutes);
router.use("/dashboard", dashboardRoutes);

export default router;
