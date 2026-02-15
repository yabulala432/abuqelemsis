import { Request, Response, NextFunction } from "express";
import {
  CreateInventoryCountSchema,
  UpdateInventoryCountSchema,
} from "./inventory-count.dto";
import { UpdateInventoryCountItemSchema } from "./inventory-count-item.dto";
import { InventoryCountService } from "./inventory-count.service";

export class InventoryCountController {
  private service = new InventoryCountService();

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = CreateInventoryCountSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          message: "Validation failed",
          errors: parsed.error.issues,
        });
      }

      const data = await this.service.createCount(parsed.data);
      return res.status(201).json(data);
    } catch (error) {
      next(error);
    }
  };

  findAll = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.findAll();
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  findById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.findById(req.params.id);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = UpdateInventoryCountSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          message: "Validation failed",
          errors: parsed.error.issues,
        });
      }

      const data = await this.service.updateCount(req.params.id, parsed.data);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  listItems = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await this.service.listItems(req.params.id);
      return res.json(items);
    } catch (error) {
      next(error);
    }
  };

  updateItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = UpdateInventoryCountItemSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          message: "Validation failed",
          errors: parsed.error.issues,
        });
      }

      const data = await this.service.updateItem(
        req.params.id,
        req.params.itemId,
        parsed.data
      );
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  report = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.report(req.params.id);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  exportReport = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.exportReportWorkbook(req.params.id);
      if (!data) return res.status(404).json({ message: "Not found" });

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${data.fileName}"`,
      );
      return res.send(data.buffer);
    } catch (error) {
      next(error);
    }
  };
}
