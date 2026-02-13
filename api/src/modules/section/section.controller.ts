import { BaseController } from "../../shared/base.controller";
import { Section } from "./section.model";
import { SectionService } from "./section.service";
import { CreateSectionSchema, UpdateSectionSchema } from "./section.dto";

export class SectionController extends BaseController<Section> {
  constructor() {
    super(new SectionService(), CreateSectionSchema, UpdateSectionSchema);
  }
}
