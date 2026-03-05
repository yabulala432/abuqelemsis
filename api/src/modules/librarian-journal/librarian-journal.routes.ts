import { Router } from "express";
import { authenticateHeader, authorize } from "../../middlewares/auth.middleware";
import { LibrarianJournalController } from "./librarian-journal.controller";

const router = Router();
const controller = new LibrarianJournalController();

router.get(
  "/assignable-users",
  authenticateHeader,
  authorize("read", "librarian_journal"),
  controller.listAssignableUsers,
);

router.get(
  "/attendance-templates",
  authenticateHeader,
  authorize("read", "librarian_journal"),
  controller.listAttendanceTemplates,
);
router.post(
  "/attendance-templates",
  authenticateHeader,
  authorize("create", "librarian_journal"),
  controller.createAttendanceTemplate,
);
router.put(
  "/attendance-templates/:id",
  authenticateHeader,
  authorize("update", "librarian_journal"),
  controller.updateAttendanceTemplate,
);
router.put(
  "/attendance-assignments",
  authenticateHeader,
  authorize("update", "librarian_journal"),
  controller.updateAttendanceAssignments,
);
router.delete(
  "/attendance-templates/:id",
  authenticateHeader,
  authorize("delete", "librarian_journal"),
  controller.deleteAttendanceTemplate,
);

router.get(
  "/journal-templates",
  authenticateHeader,
  authorize("read", "librarian_journal"),
  controller.listJournalTemplates,
);
router.get(
  "/journal-definition",
  authenticateHeader,
  authorize("read", "librarian_journal"),
  controller.getJournalDefinition,
);
router.post(
  "/journal-templates",
  authenticateHeader,
  authorize("create", "librarian_journal"),
  controller.createJournalTemplate,
);
router.put(
  "/journal-templates/:id",
  authenticateHeader,
  authorize("update", "librarian_journal"),
  controller.updateJournalTemplate,
);
router.delete(
  "/journal-templates/:id",
  authenticateHeader,
  authorize("delete", "librarian_journal"),
  controller.deleteJournalTemplate,
);

router.get(
  "/attendance-schedule",
  authenticateHeader,
  authorize("read", "librarian_journal"),
  controller.attendanceSchedule,
);
router.get(
  "/attendance-logs",
  authenticateHeader,
  authorize("read", "librarian_journal"),
  controller.listAttendanceLogs,
);
router.post(
  "/attendance-logs",
  authenticateHeader,
  authorize("create", "librarian_journal"),
  controller.createAttendanceLog,
);
router.put(
  "/attendance-logs/:id",
  authenticateHeader,
  authorize("update", "librarian_journal"),
  controller.updateAttendanceLog,
);

router.get(
  "/journal-entries",
  authenticateHeader,
  authorize("read", "librarian_journal"),
  controller.listJournalEntries,
);
router.get(
  "/journal-analytics",
  authenticateHeader,
  authorize("read", "librarian_journal"),
  controller.journalTrafficAnalytics,
);
router.post(
  "/journal-entries",
  authenticateHeader,
  authorize("create", "librarian_journal"),
  controller.createJournalEntry,
);
router.put(
  "/journal-entries/:id",
  authenticateHeader,
  authorize("update", "librarian_journal"),
  controller.updateJournalEntry,
);

export default router;
