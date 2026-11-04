import { NextFunction, Request, Response } from "express";
import { BaseController } from "../../shared/base.controller";
import { BadRequestError } from "../../errors/errors";
import { Book } from "./book.model";
import { BookService } from "./book.service";
import { CreateBookSchema, UpdateBookSchema } from "./book.dto";

export class BookController extends BaseController<Book> {
  private bookService: BookService;

  constructor() {
    const service = new BookService();
    super(service, CreateBookSchema, UpdateBookSchema);
    this.bookService = service;
  }

  exportMainData = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.bookService.exportMainDataWorkbook();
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

  exportPdf = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const html = await this.bookService.exportCatalogPdfHtml();
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.send(html);
    } catch (error) {
      next(error);
    }
  };

  importMainData = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        throw new BadRequestError("Please upload a valid Excel file.");
      }

      const summary = await this.bookService.importMainDataWorkbook(req.body);
      return res.json({
        message: "Main data imported successfully.",
        summary,
      });
    } catch (error) {
      next(error);
    }
  };
}
