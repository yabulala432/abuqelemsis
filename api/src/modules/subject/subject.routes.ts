import { Router } from "express";
import { SubjectController } from "./subject.controller";
import { authenticateHeader, authorize } from "../../middlewares/auth.middleware";

const router = Router();
const controller = new SubjectController();

router.get("/", authenticateHeader, authorize("read", "subject"), controller.findAll);
router.get("/paged", authenticateHeader, authorize("read", "subject"), controller.findAllPaginated);
router.get("/:id", authenticateHeader, authorize("read", "subject"), controller.findById);
router.post("/", authenticateHeader, authorize("create", "subject"), controller.create);
router.put("/:id", authenticateHeader, authorize("update", "subject"), controller.update);
router.delete("/:id", authenticateHeader, authorize("delete", "subject"), controller.delete);

export default router;
