import { NextFunction, Request, Response } from "express";
import { CustomRequest } from "../../middlewares/auth.middleware";
import {
  CreateAttendanceTemplateSchema,
  UpdateAttendanceAssignmentsSchema,
  UpdateAttendanceTemplateSchema,
  CreateJournalTemplateSchema,
  UpdateJournalTemplateSchema,
  CreateAttendanceLogSchema,
  UpdateAttendanceLogSchema,
  CreateJournalEntrySchema,
  UpdateJournalEntrySchema,
} from "./librarian-journal.dto";
import { LibrarianJournalService } from "./librarian-journal.service";

const isForbiddenError = (message: string) => message.toLowerCase().includes("access denied");

export class LibrarianJournalController {
  private service = new LibrarianJournalService();

  listAttendanceTemplates = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.listAttendanceTemplates();
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  createAttendanceTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = CreateAttendanceTemplateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }
      const data = await this.service.createAttendanceTemplate(parsed.data);
      return res.status(201).json(data);
    } catch (error) {
      next(error);
    }
  };

  updateAttendanceTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = UpdateAttendanceTemplateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await this.service.updateAttendanceTemplate(id, parsed.data);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  updateAttendanceAssignments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = UpdateAttendanceAssignmentsSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }
      const data = await this.service.updateAttendanceAssignments(parsed.data);
      return res.json(data);
    } catch (error: any) {
      return res.status(400).json({
        message: error?.message || "Failed to update attendance assignments",
      });
    }
  };

  deleteAttendanceTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await this.service.deleteAttendanceTemplate(id);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json({ message: "Deleted successfully" });
    } catch (error) {
      next(error);
    }
  };

  listJournalTemplates = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.listJournalTemplates();
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  getJournalDefinition = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.getFixedJournalDefinition();
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  createJournalTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = CreateJournalTemplateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }
      const data = await this.service.createJournalTemplate(parsed.data);
      return res.status(201).json(data);
    } catch (error) {
      next(error);
    }
  };

  updateJournalTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = UpdateJournalTemplateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await this.service.updateJournalTemplate(id, parsed.data);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  deleteJournalTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await this.service.deleteJournalTemplate(id);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json({ message: "Deleted successfully" });
    } catch (error) {
      next(error);
    }
  };

  attendanceSchedule = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !("id" in req.user)) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const date = String(req.query.date || "").trim();
      if (!date) {
        return res.status(400).json({ message: "date query is required" });
      }
      const data = await this.service.attendanceSchedule(date, req.user as any);
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  listAttendanceLogs = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !("id" in req.user)) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const data = await this.service.listAttendanceLogs(
        {
          from: req.query.from as string,
          to: req.query.to as string,
          user_id: req.query.user_id as string,
          template_id: req.query.template_id as string,
        },
        req.user as any,
      );
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  createAttendanceLog = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !("id" in req.user)) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const parsed = CreateAttendanceLogSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }
      const data = await this.service.createAttendanceLog(parsed.data, req.user as any);
      return res.status(201).json(data);
    } catch (error: any) {
      if (isForbiddenError(error.message || "")) {
        return res.status(403).json({ message: error.message });
      }
      return res.status(400).json({ message: error.message || "Failed to create attendance log" });
    }
  };

  updateAttendanceLog = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !("id" in req.user)) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const parsed = UpdateAttendanceLogSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await this.service.updateAttendanceLog(id, parsed.data, req.user as any);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json(data);
    } catch (error: any) {
      if (isForbiddenError(error.message || "")) {
        return res.status(403).json({ message: error.message });
      }
      return res.status(400).json({ message: error.message || "Failed to update attendance log" });
    }
  };

  listJournalEntries = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !("id" in req.user)) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const data = await this.service.listJournalEntries(
        {
          from: req.query.from as string,
          to: req.query.to as string,
          user_id: req.query.user_id as string,
          template_id: req.query.template_id as string,
        },
        req.user as any,
      );
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  journalTrafficAnalytics = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !("id" in req.user)) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const data = await this.service.journalTrafficAnalytics(
        {
          from: req.query.from as string,
          to: req.query.to as string,
          user_id: req.query.user_id as string,
          template_id: req.query.template_id as string,
        },
        req.user as any,
      );
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  createJournalEntry = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !("id" in req.user)) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const parsed = CreateJournalEntrySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }
      const data = await this.service.createJournalEntry(parsed.data, req.user as any);
      return res.status(201).json(data);
    } catch (error: any) {
      if (isForbiddenError(error.message || "")) {
        return res.status(403).json({ message: error.message });
      }
      return res.status(400).json({ message: error.message || "Failed to create journal entry" });
    }
  };

  updateJournalEntry = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !("id" in req.user)) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const parsed = UpdateJournalEntrySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await this.service.updateJournalEntry(id, parsed.data, req.user as any);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json(data);
    } catch (error: any) {
      if (isForbiddenError(error.message || "")) {
        return res.status(403).json({ message: error.message });
      }
      return res.status(400).json({ message: error.message || "Failed to update journal entry" });
    }
  };

  listAssignableUsers = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.listAssignableUsers();
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };
}
