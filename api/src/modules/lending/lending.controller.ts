import { NextFunction, Request, Response } from "express";
import { CustomRequest } from "../../middlewares/auth.middleware";
import {
  CreateBookIncidentSchema,
  CreateBookLoanSchema,
  CreateBorrowerSchema,
  ReturnBookLoanSchema,
  UpdateBookIncidentSchema,
  UpdateBorrowerSchema,
} from "./lending.dto";
import { LendingService } from "./lending.service";

export class LendingController {
  private service = new LendingService();

  listBorrowers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.listBorrowers({
        search: req.query.search as string,
        is_authorized: req.query.is_authorized as string,
        is_active: req.query.is_active as string,
      });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  createBorrower = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !("id" in req.user)) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const parsed = CreateBorrowerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }

      const data = await this.service.createBorrower(parsed.data, req.user as any);
      return res.status(201).json(data);
    } catch (error) {
      next(error);
    }
  };

  updateBorrower = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = UpdateBorrowerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }

      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await this.service.updateBorrower(id, parsed.data);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  listLoans = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.listLoans({
        from: req.query.from as string,
        to: req.query.to as string,
        status: req.query.status as string,
        borrower_id: req.query.borrower_id as string,
        issued_by_user_id: req.query.issued_by_user_id as string,
        search: req.query.search as string,
      });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  createLoan = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !("id" in req.user)) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const parsed = CreateBookLoanSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }

      const data = await this.service.createLoan(parsed.data, req.user as any);
      return res.status(201).json(data);
    } catch (error: any) {
      return res.status(400).json({ message: error.message || "Failed to create loan" });
    }
  };

  returnLoan = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !("id" in req.user)) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const parsed = ReturnBookLoanSchema.safeParse(req.body || {});
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }

      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await this.service.returnLoan(id, parsed.data, req.user as any);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json(data);
    } catch (error: any) {
      return res.status(400).json({ message: error.message || "Failed to return loan" });
    }
  };

  listIncidents = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.listIncidents({
        from: req.query.from as string,
        to: req.query.to as string,
        incident_type: req.query.incident_type as string,
        resolved: req.query.resolved as string,
        reported_by_user_id: req.query.reported_by_user_id as string,
      });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  createIncident = async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !("id" in req.user)) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const parsed = CreateBookIncidentSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }

      const data = await this.service.createIncident(parsed.data, req.user as any);
      return res.status(201).json(data);
    } catch (error: any) {
      return res.status(400).json({ message: error.message || "Failed to record incident" });
    }
  };

  updateIncident = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = UpdateBookIncidentSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
      }

      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await this.service.updateIncident(id, parsed.data);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  listAvailableCopies = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.listAvailableCopies(req.query.search as string);
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  listBookCopies = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.listBookCopies({
        search: req.query.search as string,
        status: req.query.status as string,
        section_id: req.query.section_id as string,
      });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  listLibrarians = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.listLibrarians();
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };
}
