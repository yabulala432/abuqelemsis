import { Router } from "express";
import { BookController } from "./book.controller";
import { authenticateHeader, authorize } from "../../middlewares/auth.middleware";

const router = Router();
const controller = new BookController();

router.get("/", authenticateHeader, authorize("read", "book"), controller.findAll);
router.get("/paged", authenticateHeader, authorize("read", "book"), controller.findAllPaginated);
router.get("/export/main-data", authenticateHeader, authorize("read", "book"), controller.exportMainData);
router.get("/:id", authenticateHeader, authorize("read", "book"), controller.findById);
router.post("/", authenticateHeader, authorize("create", "book"), controller.create);
router.put("/:id", authenticateHeader, authorize("update", "book"), controller.update);
router.delete("/:id", authenticateHeader, authorize("delete", "book"), controller.delete);

export default router;
