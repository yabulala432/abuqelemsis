import { Router } from "express";
import { ContentController } from "./content.controller";
import {
  authenticateHeader,
  authorize,
} from "../../middlewares/auth.middleware";

const router = Router();
const controller = new ContentController();

router.get(
  "/",
  //   authenticateHeader,
  //   authorize("read", "content"),
  controller.findAll,
);
router.get(
  "/paged",
  //   authenticateHeader,
  //   authorize("read", "content"),
  controller.findAllPaginated,
);
router.get(
  "/:id",
  //   authenticateHeader,
  //   authorize("read", "content"),
  controller.findById,
);

router.post(
  "/",
  authenticateHeader,
  authorize("create", "content"),
  controller.create,
);
router.put(
  "/:id",
  authenticateHeader,
  authorize("update", "content"),
  controller.update,
);
router.delete(
  "/:id",
  authenticateHeader,
  authorize("delete", "content"),
  controller.delete,
);

export default router;
