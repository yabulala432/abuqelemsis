import { BaseController } from "../../shared/base.controller";
import { BookCopy } from "./book-copy.model";
import { BookCopyService } from "./book-copy.service";
import { CreateBookCopySchema, UpdateBookCopySchema } from "./book-copy.dto";

export class BookCopyController extends BaseController<BookCopy> {
  constructor() {
    super(new BookCopyService(), CreateBookCopySchema, UpdateBookCopySchema);
  }
}
