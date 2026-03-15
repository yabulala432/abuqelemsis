import { Router } from "express";
import {
  authenticateHeader,
  authorize,
  requireRoles,
} from "../../middlewares/auth.middleware";
import { LendingController } from "./lending.controller";

const router = Router();
const controller = new LendingController();

router.get(
  "/borrowers",
  authenticateHeader,
  authorize("read", "lending"),
  controller.listBorrowers,
);
router.post(
  "/borrowers",
  authenticateHeader,
  requireRoles("ADMIN", "SUPER_ADMIN"),
  controller.createBorrower,
);
router.put(
  "/borrowers/:id",
  authenticateHeader,
  authorize("update", "lending"),
  controller.updateBorrower,
);

router.get(
  "/loans",
  authenticateHeader,
  authorize("read", "lending"),
  controller.listLoans,
);
router.post(
  "/loans",
  authenticateHeader,
  authorize("create", "lending"),
  controller.createLoan,
);
router.put(
  "/loans/:id/return",
  authenticateHeader,
  authorize("update", "lending"),
  controller.returnLoan,
);

router.get(
  "/incidents",
  authenticateHeader,
  authorize("read", "lending"),
  controller.listIncidents,
);
router.post(
  "/incidents",
  authenticateHeader,
  authorize("create", "lending"),
  controller.createIncident,
);
router.put(
  "/incidents/:id",
  authenticateHeader,
  authorize("update", "lending"),
  controller.updateIncident,
);

router.get(
  "/available-copies",
  authenticateHeader,
  authorize("read", "lending"),
  controller.listAvailableCopies,
);

router.get(
  "/copies",
  authenticateHeader,
  authorize("read", "lending"),
  controller.listBookCopies,
);

router.get(
  "/librarians",
  authenticateHeader,
  authorize("read", "lending"),
  controller.listLibrarians,
);

export default router;
