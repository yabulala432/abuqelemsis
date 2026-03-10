import { Router } from "express";
import { SectionController } from "./section.controller";
import {
  authenticateHeader,
  authorize,
} from "../../middlewares/auth.middleware";

const router = Router();
const controller = new SectionController();

router.get(
  "/",
  // authenticateHeader,
  // authorize("read", "section"),
  controller.findAll,
);
router.get(
  "/paged",
  // authenticateHeader,
  // authorize("read", "section"),
  controller.findAllPaginated,
);
router.get(
  "/:id",
  // authenticateHeader,
  // authorize("read", "section"),
  controller.findById,
);
router.post(
  "/",
  authenticateHeader,
  authorize("create", "section"),
  controller.create,
);
router.put(
  "/:id",
  authenticateHeader,
  authorize("update", "section"),
  controller.update,
);
router.delete(
  "/:id",
  authenticateHeader,
  authorize("delete", "section"),
  controller.delete,
);

export default router;
