import { Router } from "express";
import { BookCopyController } from "./book-copy.controller";
import { authenticateHeader, authorize } from "../../middlewares/auth.middleware";

const router = Router();
const controller = new BookCopyController();

router.get("/", authenticateHeader, authorize("read", "book_copy"), controller.findAll);
router.get("/:id", authenticateHeader, authorize("read", "book_copy"), controller.findById);
router.post("/", authenticateHeader, authorize("create", "book_copy"), controller.create);
router.put("/:id", authenticateHeader, authorize("update", "book_copy"), controller.update);
router.delete("/:id", authenticateHeader, authorize("delete", "book_copy"), controller.delete);

export default router;
