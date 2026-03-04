import { NextFunction, Request, Response } from "express";
import { DashboardService } from "./dashboard.service";

export class DashboardController {
  private service = new DashboardService();

  getStats = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.getStats();
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  getAnalytics = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.getAnalytics({
        from: req.query.from as string,
        to: req.query.to as string,
      });
      return res.json(data);
    } catch (error) {
      next(error);
    }
  };

  exportAnalytics = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.exportAnalyticsWorkbook({
        from: req.query.from as string,
        to: req.query.to as string,
      });

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      res.setHeader("Content-Disposition", `attachment; filename=\"${data.fileName}\"`);
      return res.send(data.buffer);
    } catch (error) {
      next(error);
    }
  };
}
