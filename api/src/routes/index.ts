import { Router } from "express";
import authRoutes from "../modules/auth/auth.routes";
import userRoutes from "../modules/user/user.routes";
import contentRoutes from "../modules/content/content.routes";
import sectionRoutes from "../modules/section/section.routes";
import bookRoutes from "../modules/book/book.routes";
import bookCopyRoutes from "../modules/book-copy/book-copy.routes";
import dashboardRoutes from "../modules/dashboard/dashboard.routes";
import inventoryCountRoutes from "../modules/inventory-count/inventory-count.routes";
import librarianJournalRoutes from "../modules/librarian-journal/librarian-journal.routes";
import lendingRoutes from "../modules/lending/lending.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/contents", contentRoutes);
router.use("/sections", sectionRoutes);
router.use("/books", bookRoutes);
router.use("/book-copies", bookCopyRoutes);
router.use("/inventory-counts", inventoryCountRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/librarian-journal", librarianJournalRoutes);
router.use("/lending", lendingRoutes);

export default router;
