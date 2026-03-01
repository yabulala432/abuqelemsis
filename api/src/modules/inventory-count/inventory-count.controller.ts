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
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await this.service.findById(id);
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

      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await this.service.updateCount(id, parsed.data);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  listItems = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const sortBy = Array.isArray(req.query.sort_by)
        ? req.query.sort_by[0]
        : req.query.sort_by;
      const sortOrder = Array.isArray(req.query.sort_order)
        ? req.query.sort_order[0]
        : req.query.sort_order;
      const search = Array.isArray(req.query.search)
        ? req.query.search[0]
        : req.query.search;
      const status = Array.isArray(req.query.status)
        ? req.query.status[0]
        : req.query.status;

      const items = await this.service.listItems(id, {
        sort_by: sortBy,
        sort_order: sortOrder,
        search,
        status,
      });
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

      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const itemId = Array.isArray(req.params.itemId)
        ? req.params.itemId[0]
        : req.params.itemId;
      const data = await this.service.updateItem(
        id,
        itemId,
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
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await this.service.report(id);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  exportReport = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await this.service.exportReportWorkbook(id);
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

  delete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const data = await this.service.deleteCount(id);
      if (!data) return res.status(404).json({ message: "Not found" });
      return res.json({ message: "Deleted successfully" });
    } catch (error) {
      next(error);
    }
  };
}
