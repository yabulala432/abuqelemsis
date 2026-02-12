import { BaseService } from "../../shared/base.service";
import { BookCopy } from "./book-copy.model";

export class BookCopyService extends BaseService<BookCopy> {
  constructor() {
    super(BookCopy);
  }
}
