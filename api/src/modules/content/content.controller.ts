import { BaseController } from "../../shared/base.controller";
import { Content } from "./content.model";
import { ContentService } from "./content.service";
import { CreateContentSchema, UpdateContentSchema } from "./content.dto";

export class ContentController extends BaseController<Content> {
  constructor() {
    super(new ContentService(), CreateContentSchema, UpdateContentSchema);
  }
}
