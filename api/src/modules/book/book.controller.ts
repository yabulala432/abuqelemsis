import { BaseController } from "../../shared/base.controller";
import { Book } from "./book.model";
import { BookService } from "./book.service";
import { CreateBookSchema, UpdateBookSchema } from "./book.dto";

export class BookController extends BaseController<Book> {
  constructor() {
    super(new BookService(), CreateBookSchema, UpdateBookSchema);
  }
}
