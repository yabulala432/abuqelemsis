import { BaseController } from "../../shared/base.controller";
import { Category } from "./category.model";
import { CategoryService } from "./category.service";
import { CreateCategorySchema, UpdateCategorySchema } from "./category.dto";

export class CategoryController extends BaseController<Category> {
  constructor() {
    super(new CategoryService(), CreateCategorySchema, UpdateCategorySchema);
  }
}
