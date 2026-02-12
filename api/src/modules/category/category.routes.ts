import { Router } from "express";
import { CategoryController } from "./category.controller";
import { authenticateHeader, authorize } from "../../middlewares/auth.middleware";

const router = Router();
const controller = new CategoryController();

router.get("/", authenticateHeader, authorize("read", "category"), controller.findAll);
router.get("/paged", authenticateHeader, authorize("read", "category"), controller.findAllPaginated);
router.get("/:id", authenticateHeader, authorize("read", "category"), controller.findById);
router.post("/", authenticateHeader, authorize("create", "category"), controller.create);
router.put("/:id", authenticateHeader, authorize("update", "category"), controller.update);
router.delete("/:id", authenticateHeader, authorize("delete", "category"), controller.delete);

export default router;
