import { Router } from "express";
import { DashboardController } from "./dashboard.controller";
import { authenticateHeader, authorize } from "../../middlewares/auth.middleware";

const router = Router();
const controller = new DashboardController();

router.get(
  "/stats",
  authenticateHeader,
  authorize("read", "dashboard"),
  controller.getStats,
);

router.get(
  "/analytics",
  authenticateHeader,
  authorize("read", "dashboard"),
  controller.getAnalytics,
);

router.get(
  "/analytics/export",
  authenticateHeader,
  authorize("read", "dashboard"),
  controller.exportAnalytics,
);

export default router;
