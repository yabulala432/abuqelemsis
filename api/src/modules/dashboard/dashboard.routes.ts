import { Router } from "express";
import { DashboardController } from "./dashboard.controller";
import { authenticateHeader, authorize } from "../../middlewares/auth.middleware";

const router = Router();
const controller = new DashboardController();

router.get(
  "/stats",
  authenticateHeader,
  authorize("read", "dashboard"),
  controller.getStats
);

export default router;
