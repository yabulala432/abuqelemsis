import { BaseController } from "../../shared/base.controller";
import { Subject } from "./subject.model";
import { SubjectService } from "./subject.service";
import { CreateSubjectSchema, UpdateSubjectSchema } from "./subject.dto";

export class SubjectController extends BaseController<Subject> {
  constructor() {
    super(new SubjectService(), CreateSubjectSchema, UpdateSubjectSchema);
  }
}
