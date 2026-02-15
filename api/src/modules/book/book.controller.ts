import { NextFunction, Request, Response } from "express";
import { BaseController } from "../../shared/base.controller";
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
}
