import { Router } from "express";
import { InventoryCountController } from "./inventory-count.controller";
import { authenticateHeader, authorize } from "../../middlewares/auth.middleware";

const router = Router();
const controller = new InventoryCountController();

router.get(
  "/",
  authenticateHeader,
  authorize("read", "inventory_count"),
  controller.findAll
);
router.get(
  "/:id",
  authenticateHeader,
  authorize("read", "inventory_count"),
  controller.findById
);
router.post(
  "/",
  authenticateHeader,
  authorize("create", "inventory_count"),
  controller.create
);
router.put(
  "/:id",
  authenticateHeader,
  authorize("update", "inventory_count"),
  controller.update
);
router.delete(
  "/:id",
  authenticateHeader,
  authorize("delete", "inventory_count"),
  controller.delete
);
router.get(
  "/:id/items",
  authenticateHeader,
  authorize("read", "inventory_count"),
  controller.listItems
);
router.put(
  "/:id/items/:itemId",
  authenticateHeader,
  authorize("update", "inventory_count"),
  controller.updateItem
);
router.get(
  "/:id/report",
  authenticateHeader,
  authorize("read", "inventory_count"),
  controller.report
);
router.get(
  "/:id/report/export",
  authenticateHeader,
  authorize("read", "inventory_count"),
  controller.exportReport
);

export default router;
